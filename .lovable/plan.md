

# Fix: Datas e horários indisponíveis no agendamento público

## Diagnóstico
A tabela `configuracao_horario` está vazia -- nenhum horário de funcionamento foi configurado. Sem esses dados, o calendário público desabilita todos os dias e nenhum slot é gerado.

O `HorariosTab` mostra valores padrão na UI mas só salva no banco quando o usuário clica "Salvar Todos". Se nunca salvou, a loja pública não tem horários.

## Solução
Auto-salvar os horários padrão (seg-sex 08:00-18:00) no banco quando o componente `HorariosTab` detecta que não existem registros. Isso garante que a loja pública tenha horários desde o primeiro acesso.

## Alteração em `src/components/configuracoes/HorariosTab.tsx`

No `useEffect` (linha 44-73), após o fetch retornar vazio (`data.length === 0`), inserir automaticamente os 7 dias com valores padrão no banco via `supabase.from("configuracao_horario").insert(...)` e atualizar o state com os IDs retornados.

```typescript
// Dentro do .then({ data }) no useEffect:
if (!data || data.length === 0) {
  // Auto-create default schedule
  const defaults = Array.from({ length: 7 }, (_, i) => ({
    prestador_id: user.id,
    dia_semana: i,
    ativo: i >= 1 && i <= 5,
    horario_inicio: "08:00",
    horario_fim: "18:00",
    intervalo_inicio: "12:00",
    intervalo_fim: "13:00",
    tempo_buffer: 15,
    profissional_id: null,
  }));
  const { data: inserted } = await supabase
    .from("configuracao_horario")
    .insert(defaults)
    .select();
  // Update state with inserted IDs
  if (inserted) {
    setDays(prev => prev.map(d => {
      const found = inserted.find(r => r.dia_semana === d.dia_semana);
      return found ? { ...d, id: found.id } : d;
    }));
  }
}
```

Isso fará com que os triggers já existentes atualizem a `loja_publica` automaticamente com os horários padrão, tornando as datas disponíveis no agendamento público.

