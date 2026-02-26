

# Fix: Tabs ficam carregando infinitamente

## Causa raiz
Nos três componentes (`HorariosTab`, `LojaPublicaTab`, `DiagnosticoTab`), o estado `loading` inicia como `true`. O `useEffect` verifica `if (!user) return;` -- mas quando `user` é `null` (AuthContext ainda carregando), ele retorna sem nunca chamar `setLoading(false)`, deixando o spinner rodando para sempre.

## Correção

### `HorariosTab.tsx` (linha 45)
Mudar de:
```typescript
if (!user) return;
```
Para:
```typescript
if (!user) { setLoading(false); return; }
```

### `LojaPublicaTab.tsx` (linha 25)
Mesma correção no useEffect:
```typescript
if (!user) { setLoading(false); return; }
```

### `DiagnosticoTab.tsx` (linha 21, dentro de `load`)
Mesma correção:
```typescript
if (!user) { setLoading(false); return; }
```

3 arquivos alterados, 1 linha em cada.

