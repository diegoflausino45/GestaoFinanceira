import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Pencil, Plus, Shapes, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import { Button, IconButton } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, TextInput } from '../components/ui/Field'
import { ColorPicker, IconPicker } from '../components/ui/Pickers'
import { EmptyState, ErrorNotice, Skeleton } from '../components/ui/Feedback'
import { Modal, ModalFooter } from '../components/ui/Modal'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { DEFAULT_CATEGORY_COLOR } from '../lib/palette'
import { categoryIcon } from '../lib/icons'
import { cn } from '../lib/cn'
import type { Category, TransactionType } from '../types/database'

interface FormState {
  name: string
  type: TransactionType
  color: string
  icon: string
}

function emptyForm(type: TransactionType): FormState {
  return { name: '', type, color: DEFAULT_CATEGORY_COLOR, icon: 'tag' }
}

export function Categories() {
  const { categories, loading, error, refresh } = useData()
  const { toast } = useToast()

  const [tab, setTab] = useState<TransactionType>('expense')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [form, setForm] = useState<FormState>(() => emptyForm('expense'))
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null)

  useEffect(() => {
    if (!formOpen) return
    setFormError(null)
    setForm(
      editing
        ? { name: editing.name, type: editing.type, color: editing.color, icon: editing.icon }
        : emptyForm(tab)
    )
  }, [formOpen, editing, tab])

  const visible = categories.filter((c) => c.type === tab)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const name = form.name.trim()
    if (!name) {
      setFormError('Informe um nome.')
      return
    }

    setSaving(true)
    setFormError(null)

    const payload = { name, type: form.type, color: form.color, icon: form.icon }
    const { error } = editing
      ? await supabase.from('categories').update(payload).eq('id', editing.id)
      : await supabase.from('categories').insert(payload)

    setSaving(false)

    if (error) {
      setFormError(
        error.code === '23505'
          ? 'Já existe uma categoria com esse nome e tipo.'
          : error.message
      )
      return
    }

    toast(editing ? 'Categoria atualizada.' : 'Categoria criada.')
    setFormOpen(false)
    refresh()
  }

  async function handleDelete() {
    if (!pendingDelete) return
    const { error } = await supabase.from('categories').delete().eq('id', pendingDelete.id)
    if (error) {
      toast(error.message, 'error')
    } else {
      toast('Categoria excluída.')
      refresh()
    }
    setPendingDelete(null)
  }

  return (
    <>
      <PageHeader title="Categorias" description="Organize receitas e despesas por categoria.">
        <Button
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus className="size-4" />
          Nova categoria
        </Button>
      </PageHeader>

      <div
        role="tablist"
        aria-label="Tipo de categoria"
        className="mb-4 inline-flex gap-1 rounded-lg bg-elevated p-1"
      >
        {(['expense', 'income'] as const).map((value) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              'rounded-md px-4 py-1.5 text-sm font-medium transition-colors duration-150',
              tab === value
                ? 'bg-surface text-ink shadow-[var(--shadow-card)]'
                : 'text-ink-3 hover:text-ink'
            )}
          >
            {value === 'income' ? 'Receitas' : 'Despesas'}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4">
          <ErrorNotice message={error} />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={Shapes}
            title="Nenhuma categoria"
            description={`Crie sua primeira categoria de ${tab === 'income' ? 'receita' : 'despesa'}.`}
            action={
              <Button
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                <Plus className="size-4" />
                Nova categoria
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((category) => {
            const Icon = categoryIcon(category.icon)
            return (
              <li
                key={category.id}
                className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]"
              >
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: `${category.color}1f` }}
                >
                  <Icon aria-hidden className="size-5" style={{ color: category.color }} />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                  {category.name}
                </span>
                <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
                  <IconButton
                    label="Editar"
                    onClick={() => {
                      setEditing(category)
                      setFormOpen(true)
                    }}
                  >
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton label="Excluir" onClick={() => setPendingDelete(category)}>
                    <Trash2 className="size-4" />
                  </IconButton>
                </span>
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Editar categoria' : 'Nova categoria'}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {formError && <ErrorNotice message={formError} />}

          <Field label="Nome">
            {(id) => (
              <TextInput
                id={id}
                value={form.name}
                maxLength={40}
                autoFocus
                placeholder="Ex.: Alimentação"
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            )}
          </Field>

          <div>
            <p className="mb-1.5 text-sm font-medium text-ink-2">Tipo</p>
            <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-lg bg-elevated p-1">
              {(['expense', 'income'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={form.type === value}
                  onClick={() => setForm({ ...form, type: value })}
                  className={cn(
                    'rounded-md py-2 text-sm font-medium transition-colors duration-150',
                    form.type === value
                      ? 'bg-surface text-ink shadow-[var(--shadow-card)]'
                      : 'text-ink-3 hover:text-ink'
                  )}
                >
                  {value === 'income' ? 'Receita' : 'Despesa'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-ink-2">Cor</p>
            <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium text-ink-2">Ícone</p>
            <IconPicker value={form.icon} onChange={(icon) => setForm({ ...form, icon })} />
          </div>

          <ModalFooter>
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Salvar' : 'Criar'}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir categoria"
        message={
          pendingDelete
            ? `"${pendingDelete.name}" será removida. As transações dessa categoria passam a ficar sem categoria, e os orçamentos ligados a ela são apagados.`
            : ''
        }
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  )
}
