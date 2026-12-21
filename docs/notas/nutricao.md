# Nutrição

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

## Nutrição: marcações pela app (18 de dezembro de 2026)

- Nutricionista: Dra. Beatriz Ferreira. Terá conta pessoal na gestão com o
  módulo "Nutrição" (Administração → Contas) e gere ela a agenda e as
  marcações.
- **Gestão** (`app/painel/[estudio]/nutricao`, regras em
  `lib/data/nutricao.ts`): horas disponíveis por estúdio e dia (hora de
  início e de fim; "Todas as semanas" repete até ao fim do mês seguinte),
  "Por rever" (marcações da app e desmarcações do cliente), próximas
  consultas, marcar à mão. Aprovar, ajustar horário ou cancelar. O menu
  mostra quantas há por rever. Tabelas `nutricao_disponibilidade` e
  `nutricao_consultas` (não usam `agenda_eventos`, para não mexer nas
  contas dos treinos nem nos lembretes). A marcação passa sempre por
  `marcar_consulta_nutricao`: sem sobreposições em nenhum estúdio (a
  nutricionista é uma só); pela app, só a partir de amanhã, até ao fim do
  mês seguinte, dentro das horas disponíveis e até 2 marcadas por cliente.
- **App do cliente**: "Quero saber mais" da Nutrição abre
  `/servicos/nutricao` (os outros serviços continuam a criar a lead). A
  página mostra o preço (o plano de Nutrição mais barato, hoje 40 €),
  pergunta se é a primeira consulta (horários de 1 hora; senão 45
  minutos), presencial (escolhe o estúdio) ou online, e mostra os dias e
  horas livres deste mês e do seguinte. A gestão calcula os horários e
  copia-os (info `nutricao`); a app não tem lógica de horários. A
  marcação fica logo confirmada. Marcações tem o botão "Marcar consulta de
  nutrição" (para quem já é cliente da Nutrição).
- Desmarcar pela app: até 24 horas antes. Na véspera (e no próprio dia até
  à hora), o Hoje pergunta "Confirma que vem?"; "Não posso ir" desmarca.
  Uma consulta desmarcada pelo cliente volta a "Por rever" para a
  nutricionista ver. "Horário ajustado" aparece quando ela muda a hora.
- As consultas não contam para a presença por QR.
- Lembrete por SMS das consultas: por fazer, precisa do texto aprovado.
- Pagamento no estúdio ou por MB Way; a app não recebe pagamentos.
