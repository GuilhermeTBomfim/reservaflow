---
name: vercel-react-best-practices
description: Práticas de React compatíveis com Vite no ReservaFlow.
---

# vercel-react-best-practices

- Use eventos para ações explícitas e derive valores durante a renderização. Use efeitos para sincronização externa e encerre requisições ou listeners ao desmontar.
- Paralelize consultas independentes. Compartilhe chaves e invalidações via TanStack Query e mantenha filtros e paginação na URL.
- Use importação dinâmica e memoização quando houver benefício medido.
- Consulte a revisão upstream em [Skills do ReservaFlow](../README.md).
