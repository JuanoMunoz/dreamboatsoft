# DreamboatSoft

Somos una startup colombiana que brinda soluciones **Production Grade** 
a nuestros colaboradores.

Hacemos automatizaciones para tu empresa, involucrando excels, envío de correos programados, soluciones con IA
además te creamos una página optimizada con marketing y te ayudamos a la creación de campañas publicitarias para potenciarla rápidamente

Hacemos agentes de llamada para tu empresa, sistema de inventario, sistema de generación de factujras para imprimir en pos, en general cualquier automatizacióin, proceso, funcionalidad o página que necesiten.


# SEO / GEO

`npm run build` compila la SPA y luego ejecuta `scripts/seo/generate.mjs`, que escribe en `dist/` HTML estático
indexable sin JavaScript:

- `/automatizacion-empresas/`, `/automatizacion-pymes/`, `/catalogo/`, `/automatizacion/`, `/sectores/`, `/empresa/`, `/preguntas-frecuentes/`
- `/automatizacion/<ciudad>/` y `/automatizacion-pymes/<ciudad>/` (ciudades de Colombia)
- `/catalogo/<automatizacion>/` y `/catalogo/categoria/<categoria>/`
- `/sectores/<sector>/`
- `sitemap.xml` (índice) + `sitemap-*.xml`, `robots.txt`, `llms.txt`, `llms-full.txt`, `404.html`

Los contenidos viven en `scripts/seo/data/` (`company.mjs`, `catalog.mjs`, `cities.mjs`, `sectors.mjs`).
Para agregar una ciudad, automatización o sector basta con añadir una entrada; el generador valida las referencias
cruzadas y falla el build si algún slug no existe. `npm run seo:generate` regenera solo las páginas.
