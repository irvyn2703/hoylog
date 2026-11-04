const protocol = '2025-03-26'

const instructions = [
  'Hoylog guarda avances diarios. Una idea por llamada a log_progress.',
  'occurred_on es YYYY-MM-DD. Si se omite, el avance queda en hoy, America/Mexico_City.',
  'list_progress lista entre dos fechas inclusive.',
  'update_note edita una tarjeta por id. Solo envía los campos a cambiar. title vacío quita el título. is_active false la saca del pizarrón.',
].join(' ')

const date = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }
const color = { type: 'string', enum: ['yellow', 'pink', 'mint', 'lilac', 'peach'] }

const tools = [
  {
    name: 'log_progress',
    description: 'Guarda un avance diario en Hoylog. Una idea por llamada. occurred_on es YYYY-MM-DD; si se omite, usa hoy en America/Mexico_City.',
    inputSchema: {
      type: 'object',
      properties: {
        body: { type: 'string', minLength: 1 },
        occurred_on: date,
        title: { type: 'string' },
        color,
      },
      required: ['body'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_progress',
    description: 'Lista avances entre dos fechas inclusive (YYYY-MM-DD).',
    inputSchema: {
      type: 'object',
      properties: { from: date, to: date },
      required: ['from', 'to'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_note',
    description: 'Edita una tarjeta por id (avance o nota). Solo envía los campos a cambiar. title vacío la quita. is_active false la saca del pizarrón. occurred_on solo aplica a avances.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        body: { type: 'string', minLength: 1 },
        title: { type: 'string' },
        color,
        occurred_on: date,
        is_active: { type: 'boolean' },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
]

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, mcp-protocol-version',
  'Access-Control-Expose-Headers': 'MCP-Protocol-Version',
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'MCP-Protocol-Version': protocol },
  })
}

function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
}

function toolResult(id, value, isError = false) {
  return json({
    jsonrpc: '2.0',
    id,
    result: {
      content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }],
      isError,
    },
  })
}

function bearer(req) {
  const header = req.headers.get('authorization') || ''
  const match = header.match(/^Bearer\s+(\S+)$/i)
  return match ? match[1] : ''
}

async function callRpc(name, args) {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_ANON_KEY')
  if (!url || !key) throw new Error('Falta la configuración de Supabase.')
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  })
  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!response.ok) throw new Error(data?.message || 'No se pudo completar.')
  return data
}

function argumentsFor(name, token, args) {
  if (name === 'log_progress') {
    return ['hoylog_log_progress', {
      p_token: token,
      p_body: args.body,
      p_title: args.title ?? null,
      p_color: args.color ?? 'yellow',
      p_occurred_on: args.occurred_on ?? null,
    }]
  }
  if (name === 'list_progress') {
    return ['hoylog_list_progress', {
      p_token: token,
      p_from: args.from,
      p_to: args.to,
    }]
  }
  if (name === 'update_note') {
    return ['hoylog_update_note', {
      p_token: token,
      p_id: args.id,
      p_body: args.body ?? null,
      p_title: args.title ?? null,
      p_touch_title: Object.prototype.hasOwnProperty.call(args, 'title'),
      p_color: args.color ?? null,
      p_occurred_on: args.occurred_on ?? null,
      p_is_active: args.is_active ?? null,
    }]
  }
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return json(rpcError(null, -32600, 'Usa POST.'), 405)

  let request
  try {
    request = await req.json()
  } catch {
    return json(rpcError(null, -32700, 'JSON inválido.'), 400)
  }
  if (Array.isArray(request) || request?.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    return json(rpcError(request?.id ?? null, -32600, 'Solicitud JSON-RPC inválida.'), 400)
  }

  const { id, method, params = {} } = request
  const token = bearer(req)
  if (!token) return json(rpcError(id, -32001, 'Falta el token de Hoylog.'), 401)

  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return new Response(null, { status: 202, headers: cors })
  }
  if (method === 'initialize') {
    return json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: protocol,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'hoylog', version: '0.3.0' },
        instructions,
      },
    })
  }
  if (method === 'ping') return json({ jsonrpc: '2.0', id, result: {} })
  if (method === 'tools/list') return json({ jsonrpc: '2.0', id, result: { tools } })
  if (method !== 'tools/call') return json(rpcError(id, -32601, 'Método MCP no encontrado.'))

  const call = argumentsFor(params.name, token, params.arguments || {})
  if (!call) return toolResult(id, 'Herramienta no encontrada.', true)
  try {
    return toolResult(id, await callRpc(call[0], call[1]))
  } catch (error) {
    return toolResult(id, error.message || 'No se pudo completar.', true)
  }
})
