# hoylog-mcp

Servidor MCP de [Hoylog](https://irvyn2703.github.io/hoylog/). Tools: `log_progress`, `list_progress`, `update_note`.

`SUPABASE_URL` y `SUPABASE_ANON_KEY` son las públicas del proyecto (la misma anon key que usa la web). **No** uses la `service_role`. Cada persona crea **su** `HOYLOG_TOKEN`.

Hace falta **Node 22 o superior**. En una terminal: `node -v`.

## Cursor

El servidor es un endpoint. En `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "hoylog": {
      "url": "https://vgnfgynqlcghduxxctpg.supabase.co/functions/v1/mcp",
      "headers": {
        "Authorization": "Bearer hyl_…",
        "apikey": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZnbmZneW5xbGNnaGR1eHhjdHBnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc4NjQ4NzYsImV4cCI6MjEwMzQ0MDg3Nn0.4J2cab57sGUV74i8FHJLqtv4qF3iWRELb60T3gHXShg"
      }
    }
  }
}
```

1. Entra a https://irvyn2703.github.io/hoylog/ y crea un token en **MCP**.
2. Sustituye `hyl_…` por ese token.
3. Recarga la ventana de Cursor para que tome la URL.

La `apikey` es la anon key pública del proyecto. El token de Hoylog va en `Authorization`.
