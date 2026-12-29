# Project memory

## Product intent & audience

- App de estudos em português com um tutor IA chamado **Davi** (chat) e aulas em sequência.
- Fluxo central: o aluno faz perguntas à IA da Davi; perguntas que valem um quiz são convertidas automaticamente em **cartões de quiz** (pergunta, 4 opções, resposta correta, explicação).
- Cartões de quiz **não aparecem no chat**; são armazenados no banco e exibidos de forma **aleatória entre as aulas** (aprox. 50% das vezes, ao abrir/avançar de aula) antes do conteúdo.

## Brand personality & voice

- Tom de tutor próximo e didático, em português (pt-BR).

## Visual design & UX direction

- Layout com aulas em fluxo sequencial e chat da Davi posicionado ao lado (painel lateral).
- Cartões de quiz como componente intercalado no fluxo de aulas, com feedback de resposta e explicação.

## Decisions, constraints & rationale

- Stack: Supabase (banco + edge function para chamadas de IA) + frontend React/Vite.
- Edge function implementa **troca automática de chaves**: tenta `VITE_GEMINI_API_KEY` primeiro; em caso de falha (erro, chave inválida, limite), usa `VITE_OPENROUTER_API_KEY` de forma transparente ao aluno. Se nenhuma estiver configurada, exibe mensagem clara.
- As duas chaves devem ser adicionadas como **secrets do projeto** (painel Supabase, Edge Functions > Secrets) — **nenhuma delas foi adicionada ainda**; app aguarda configuração para a IA funcionar.
- Banco já criado (incluindo tabelas de aulas, cartões de quiz e conversas); RLS habilitado com política `authenticated` (havia erro de digitação corrigido).
- Duas aulas de exemplo foram cadastradas para o fluxo funcionar desde o início.
- Build concluído e edge function de IA publicada com sucesso.

## Open questions & assumptions

- Assunção: frequência de quiz aleatória fixada em ~50% das trocas de aula (não confirmado pelo usuário).
- Pendência do usuário: adicionar as chaves de IA aos secrets.
- Assunção: autenticação/RLS padrão Supabase atende; não foi discutido modelo de contas de alunos.