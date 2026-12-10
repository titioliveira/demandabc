# BC em Pauta

Portal comunitário de Balneário Camboriú. As páginas usam HTML, CSS e JavaScript; a camada de conta e dados compartilhados usa Supabase Auth e Postgres com Row Level Security.

## Conectar o backend

O portal ainda não está ligado a um projeto Supabase. Para ativar cadastros, votos e publicações:

1. Crie um projeto Supabase e abra o **SQL Editor**.
2. Execute todo o arquivo [`supabase/schema.sql`](supabase/schema.sql).
3. Em Authentication → URL Configuration, configure a URL do portal e as URLs de retorno para recuperação de senha e confirmação de e-mail.
4. Configure SMTP para que os e-mails de confirmação e recuperação possam ser entregues aos moradores.
5. Copie o Project URL e a chave pública `publishable` (ou `anon`, em projetos com chaves legadas) para `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` em [`src/config.js`](src/config.js).
6. Publique o site em HTTPS e abra `cadastro.html` para criar a primeira conta.

Use somente a chave pública no navegador. Nunca copie `service_role`, `secret key` ou senha do banco para os arquivos do site. O schema habilita RLS e mantém perfil e escolhas de voto fora das consultas públicas. Se qualquer consulta não autorizada falhar, não remova as políticas de segurança.

O projeto pode ser hospedado como site estático. Em GitHub Pages, configure o branch `main` e a pasta raiz. A chave pública não é secreta; proteções de acesso dependem das políticas SQL executadas no projeto.

## SEO e dados estruturados

- `index.html` informa os dados estruturados `Organization` e `WebSite` em JSON-LD; as páginas públicas usam `WebPage`.
- `sitemap.xml` lista a página inicial, demandas, classificados, agenda, telefones úteis e aviso de privacidade. As páginas de cadastro e envio ficam fora do sitemap e usam `noindex,follow`.
- `robots.txt` permite rastreamento e aponta para o sitemap.
- Os endereços canônicos usam atualmente `https://titioliveira.github.io/demandabc/`, como base planejada para GitHub Pages. Se o portal usar outro domínio ou ainda não estiver publicado no GitHub Pages, atualize a base no sitemap, no robots.txt e nos metadados canônicos/Schema.org antes de enviar o sitemap ao Google Search Console.

Para configurar o convite do grupo comunitário, preencha `WHATSAPP_GROUP_URL` em `src/config.js` depois de criar o link permanente.

## Funcionalidades conectadas

- `cadastro.html`: e-mail, senha, nome, residência, tempo de moradia, bairro, ano de nascimento e sexo biológico opcional. A senha da conta é solicitada de novo para confirmar o voto.
- `index.html`: enquete compartilhada, um voto por conta, com resultado agregado.
- `demandas.html`, `classificados.html` e `eventos.html`: vitrines públicas de participação, com filtros e visualização das publicações.
- `publicar-demanda.html`, `publicar-classificado.html` e `sugerir-evento.html`: formulários em páginas próprias, disponíveis apenas para contas conectadas; para classificados há cadastro específico para produtos, imóveis para alugar, empregos e serviços, com fotos públicas no bucket `listing-photos` limitadas à pasta do usuário.
- `telefones.html`: contatos e serviços públicos.
- `privacidade.html`: aviso inicial do protótipo.

Se as credenciais do projeto não estiverem configuradas, cadastro, votação e envio de conteúdo permanecem desativados com uma mensagem de configuração pendente. O clima depende do serviço Open-Meteo.

## Dados e moderação

Nome, e-mail, bairro, ano de nascimento e sexo biológico não são exibidos publicamente. O voto é associado à conta no banco para impedir duplicidade; o site mostra apenas a soma por opção. Não é uma votação oficial nem uma consulta eleitoral. Demandas, anúncios e eventos são públicos após envio. Cada autor pode apagar seu conteúdo e encerrar sua conta; ainda é preciso definir um canal operacional de suporte/moderação antes de divulgar amplamente o portal.

O aviso de privacidade é um ponto de partida e precisa ser completado com a identificação do responsável pelo portal, contato, prazos de retenção e revisão jurídica antes do lançamento ao público.

