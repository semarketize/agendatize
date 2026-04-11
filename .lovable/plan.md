

# Auditoria Completa de Row Level Security (RLS)

## Estado Atual: RLS já está ATIVO em todas as tabelas

O linter do banco de dados confirma que **todas as 13 tabelas já possuem RLS habilitado**. Nenhuma tabela está desprotegida. A seguir, o mapeamento detalhado de cada tabela com suas políticas e avaliação.

---

## Mapa de Políticas por Tabela

### 1. `profiles` — ✅ Correto
| Operação | Quem pode | Condição |
|----------|-----------|----------|
| SELECT | Dono ou Admin | `auth.uid() = id OR has_role(admin)` |
| INSERT | Dono | `auth.uid() = id` |
| UPDATE | Dono | `auth.uid() = id` |
| DELETE | Ninguém | Sem política |

**Avaliação**: Seguro. Dados pessoais protegidos.

### 2. `agendamentos` — ✅ Correto
| Operação | Quem pode | Condição |
|----------|-----------|----------|
| ALL (CRUD) | Dono ou Admin | `auth.uid() = prestador_id OR has_role(admin)` |
| INSERT | Público | Validação de campos obrigatórios |

**Avaliação**: Público pode criar agendamentos (necessário para booking). SELECT público removido — acesso via RPC `get_slots_for_date`. Cancelamento via RPC `cancel_by_token`.

### 3. `avaliacoes` — ✅ Correto
| Operação | Quem pode | Condição |
|----------|-----------|----------|
| ALL | Dono ou Admin | `auth.uid() = prestador_id OR has_role(admin)` |
| SELECT | Público | `true` (exibir avaliações na loja) |

**Avaliação**: INSERT público removido — inserção via RPC `submit_review` com validação de token.

### 4. `servicos` — ✅ Correto
| Operação | Quem pode | Condição |
|----------|-----------|----------|
| SELECT | Dono/Admin + Público | Owner check + `true` para leitura pública |
| INSERT | Dono | `auth.uid() = prestador_id` |
| UPDATE | Dono ou Admin | `auth.uid() = prestador_id OR has_role(admin)` |
| DELETE | Dono ou Admin | Idem |

**Avaliação**: Leitura pública é intencional (serviços são exibidos na página de agendamento).

### 5. `profissionais` — ✅ Correto
| Operação | Quem pode | Condição |
|----------|-----------|----------|
| SELECT | Dono ou Admin | `auth.uid() = owner_id OR has_role(admin)` |
| INSERT/UPDATE/DELETE | Dono (ou Admin) | Owner check |

**Avaliação**: Sem acesso público direto. Dados de profissionais na loja pública vêm do JSON em `loja_publica`.

### 6. `cupons` — ⚠️ Ponto de atenção menor
| Operação | Quem pode | Condição |
|----------|-----------|----------|
| ALL | Dono ou Admin | `auth.uid() = prestador_id OR has_role(admin)` |
| SELECT | Público | `ativo = true` |

**Avaliação**: Cupons ativos são visíveis publicamente (códigos e valores de desconto). Funcional, mas idealmente deveria ser substituído por uma RPC que valida o código sem expor a lista completa.

### 7. `loja_publica` — ✅ Correto
| Operação | Quem pode | Condição |
|----------|-----------|----------|
| SELECT | Público | `true` (é a vitrine pública) |
| ALL | Dono | `auth.uid() = prestador_id` |

### 8. `configuracao_horario` — ✅ Correto
| Operação | Quem pode | Condição |
|----------|-----------|----------|
| ALL | Dono ou Admin | Owner check |
| SELECT | Público | `true` (necessário para calcular horários disponíveis) |

### 9. `bloqueio_horario` — ✅ Correto
| Operação | Quem pode | Condição |
|----------|-----------|----------|
| ALL | Dono ou Admin | Owner check |
| SELECT | Público | `true` (necessário para booking) |

### 10. `admin_logs` — ✅ Correto
| Operação | Quem pode |
|----------|-----------|
| SELECT/INSERT | Apenas Admin |
| UPDATE/DELETE | Ninguém |

### 11. `user_roles` — ✅ Correto
| Operação | Quem pode |
|----------|-----------|
| SELECT | Dono (próprios roles) |
| ALL | Admin |

### 12. `platform_notifications` — ✅ Correto
| Operação | Quem pode |
|----------|-----------|
| ALL | Admin |
| SELECT | Qualquer autenticado |

### 13. `platform_settings` — ✅ Correto
| Operação | Quem pode |
|----------|-----------|
| ALL | Admin |
| SELECT | Qualquer autenticado |

---

## Conclusão

**Nenhuma ação é necessária.** Todas as 13 tabelas já têm RLS habilitado com políticas adequadas ao uso da aplicação. Os dados sensíveis (agendamentos com PII, avaliações) já são protegidos por RPCs com `SECURITY DEFINER`.

A única melhoria opcional seria restringir a tabela `cupons` para não expor a lista completa de cupons ativos publicamente (substituir por uma RPC de validação por código). Isso já foi identificado em auditorias anteriores.

