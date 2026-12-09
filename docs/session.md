# Configuração de sessão

Defina `APP_DOMAIN` com o hostname público da aplicação, sem `https://`, porta ou caminho: por exemplo, `app.exemplo.com`. Para desenvolvimento local, use `APP_DOMAIN=localhost` e `NEXT_PUBLIC_WEBSERVER_PORT=3000`. A variável define a origem usada pelo serviço; em produção, a aplicação deve ser publicada por HTTPS.

O cookie de sessão usa `HttpOnly`, `SameSite=Lax` e `Path=/`. O atributo `Secure` é ativado em produção, em ambientes Vercel e quando `APP_DOMAIN` aponta para um host diferente de `localhost`. O atributo `Domain` é omitido de propósito: assim, cada serviço mantém seu cookie restrito ao host que o emitiu, sem compartilhá-lo automaticamente com subdomínios.

Em previews com domínio próprio, configure `APP_DOMAIN` para o hostname daquele preview. Sem a variável, a URL fornecida pela Vercel continua sendo usada. Definir `APP_DOMAIN` não configura TLS, HSTS ou proteção contra CSRF por si só; essas medidas devem ser tratadas na hospedagem e nos endpoints que alteram estado.
