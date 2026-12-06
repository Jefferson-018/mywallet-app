# MyWallet — Gerenciador Financeiro Inteligente

Aplicação web para controle de finanças pessoais. Gerencie entradas e saídas, acompanhe metas por categoria, organize contas fixas e veja a evolução do seu dinheiro mês a mês.

**Demo:** https://mywallet-app-chi.vercel.app/

## Funcionalidades

### Controle
- Login seguro com conta Google (Firebase Auth)
- Dashboard com Entradas, Saídas e Saldo do mês
- Adicionar, editar e excluir transações
- Histórico com busca por texto e filtro por categoria e por mês
- Gráfico de rosca (Entradas x Saídas) e gastos diários

### Cartões
- Cadastro de cartões com banco e bandeira (Nubank, Itaú, BB, Santander, Bradesco, Inter, C6; Visa, Mastercard, Elo, Hipercard, Amex)
- Fatura atualizada automaticamente ao lançar um gasto no cartão
- Fatura completa: limite do cartão, saldo disponível, dia de fechamento e botão "Marcar fatura como paga" (zerar a fatura não lança despesa nova — a despesa já foi contada na compra)
- Parcelamento: ao lançar uma compra no cartão, dá para dividir em até 24x — cada parcela é lançada no mês certo, sem duplicar, e só a parcela do mês entra na fatura

### Contas bancárias
- Contas bancárias e carteira, cada uma com seu saldo (conta corrente, poupança, dinheiro)
- Transferência entre contas — não conta como gasto nem como receita
- Saldo total em contas, somado ao patrimônio

### Orçamento e metas de sonho
- Orçamento do mês: total planejado e quanto ainda resta, no total e por categoria
- Metas de sonho (viagem, reserva de emergência, carro): valor alvo em R$, quanto já foi guardado e progresso — botão "Guardar" soma um valor à meta
- Assinaturas: contas fixas de saída somadas, com o custo total por mês

### Previsão e insights
- Previsão de fim de mês pelo ritmo dos dias já passados (gasto projetado e saldo previsto)
- Insights: maior gasto do mês, categoria que mais pesa e variação vs. mês anterior

### O que merece atenção (camada local)
- Regras simples sobre os seus próprios dados, na Visão geral: cobranças duplicadas no mês, metas estouradas e contas vencendo
- Pergunte ao MyWallet: pergunta em linguagem natural ("quanto gastei com mercado esse mês?") respondida só com os seus lançamentos — sem IA externa, sem API paga
- Patrimônio: saldo das contas + investimentos registrados manualmente (valor e rendimento informado por você). O app não conecta em banco nenhum, não usa Open Finance e não pede senha de banco.

### Importar extrato (CSV)
- Importação manual do extrato do banco em CSV (arrastar e soltar ou escolher o arquivo), com prévia antes de confirmar
- Categorização automática por palavras-chave na descrição (mercado, Uber, Netflix...)
- Lançamentos já importados não entram de novo (sem duplicar)
- Arquivo CSV de exemplo disponível no próprio app

### Metas e contas fixas
- Metas de gasto por categoria, com barra de progresso no mês
- Contas fixas e recorrentes (aluguel, internet, salário) com dia de vencimento
- Botão "Gerar no mês" lança a conta como transação (sem duplicar)
- Lembretes de vencimento: vencidas, vence hoje e próximos 3 dias

### Evolução e comparativo
- Gráfico de evolução dos últimos 6 meses
- Comparativo do mês atual com o anterior (entradas, saídas e saldo)
- Histórico mensal clicável: toque num mês para ver os lançamentos dele

### Exportar
- Exportar CSV do mês filtrado
- Exportar PDF do mês filtrado (relatório para impressão)

### Planos e compartilhamento
- Plano Gratuito: todas as funções de controle, metas e contas fixas
- Plano Pro (demonstração, nada é cobrado): libera compartilhar a carteira com outra pessoa por e-mail — quem recebe vê a carteira somente para leitura
- Ative o Pro de demonstração no próprio app, na seção "Plano e compartilhamento"

### Outras
- Modo escuro (automático pelo sistema ou manual)
- Design responsivo (PC e celular)
- Página de saúde do app: `saude.html`
- Testes das funções de cálculo: `tests.html` ou `node finance.test.mjs`

## Tecnologias

- HTML5, JavaScript (ES6+, módulos), TailwindCSS
- Firebase Auth (login Google) e Firestore (dados)
- Chart.js (gráficos)
- Sem build: arquivos estáticos, deploy na Vercel

## Como rodar

Não é necessária instalação nem build:

```bash
git clone https://github.com/Jefferson-018/mywallet-app.git
```

Abra o arquivo `index.html` em qualquer navegador — ou acesse a demo. Faça login com Google para usar.

Para rodar os testes das funções de cálculo (precisa do Node.js):

```bash
node finance.test.mjs
```

## Estrutura

- `index.html` — telas do app
- `app.js` — lógica (transações, cartões, metas, contas fixas, planos, compartilhamento)
- `finance.js` — funções puras de cálculo (totais, agrupamento mensal, comparativo, metas, vencimentos, CSV, previsão, atenção, pergunta), usadas pelo app e pelos testes
- `firebase.js` — configuração do Firebase e exports do Auth/Firestore
- `firestore.rules` — regras de acesso do Firestore
- `finance.test.mjs` — testes automatizados das funções de cálculo
- `tests.html` — os mesmos testes, para rodar no navegador
- `saude.html` — página de saúde do app

## Regras do Firestore

O arquivo `firestore.rules` garante que cada usuário só lê e altera os próprios dados (transações, cartões, metas e contas fixas), e que convidados só leem a carteira compartilhada com eles.

**Importante:** as regras não são aplicadas automaticamente pelo GitHub ou pela Vercel. Para valerem, publique o arquivo no console do Firebase: Firebase Console > Firestore Database > Regras > cole o conteúdo de `firestore.rules` > Publicar.

## Licença

MIT — veja o arquivo `LICENSE`.

---

Desenvolvido por Jefferson Toledo.
