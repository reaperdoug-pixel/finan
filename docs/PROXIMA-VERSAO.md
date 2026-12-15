# Próxima versão

Ideias combinadas com o dono do produto que ficam fora da versão atual. Nada daqui está implementado; cada item vira decisão em `DECISOES.md` e tarefa de plano quando for começar.

> As sugestões da revisão de 15/12/2026 saíram desta lista e foram implementadas: orçamento mensal (decisão 54), recorrência/parcelamento (decisão 55) e transferências/fatura do cartão (decisão 56).

## Titular gerencia os próprios convites, se o admin liberar

Pedido em 10/12/2026. Hoje o painel de convites, a redefinição de senha e os dados de uso ficam só com o admin, na tela **Titulares**.

O que se quer depois:

- O admin libera, por titular, que ele gerencie os convites do próprio espaço (uma chave por titular, desligada por padrão).
- Com a chave ligada, o titular vê na tela **Pessoas**:
  - os convites de vinculado com status (aguardando aceite, vencido, cancelado) e o prazo;
  - **Cancelar** um convite pendente e **Gerar de novo** um vencido ou cancelado, sempre dentro do limite de acessos (decisão 40);
  - **Redefinir senha** dos vinculados do espaço dele;
  - último acesso e número de logins de cada vinculado.
- Tudo com senha e log, como hoje. O titular nunca vê nem mexe em outro espaço.
- A API já tem as peças com escopo por titular (`revogarConvite` aceita `escopoTitularId`); faltam a chave, as rotas do titular, os testes de isolamento e de reautenticação e a tela.
