import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresaId } from '@/hooks/useEmpresaId';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Users, UserPlus, Search, Shield, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { TipoUsuario, StatusUsuario } from '@/types/auth';

interface ProfileRow {
  id: string;
  user_id: string;
  nome: string;
  email: string | null;
  tipo_usuario: TipoUsuario;
  status: StatusUsuario;
  avatar_url: string | null;
  created_at: string;
}

const ROLE_LABELS: Record<TipoUsuario, string> = {
  admin: 'Admin',
  operador: 'Operador',
  tecnico: 'Técnico',
  cliente: 'Cliente',
  dev: 'Dev',
};

const ROLE_COLORS: Record<TipoUsuario, string> = {
  admin: 'bg-primary/15 text-primary border-primary/30',
  dev: 'bg-chart-4/15 text-chart-4 border-chart-4/30',
  tecnico: 'bg-chart-2/15 text-chart-2 border-chart-2/30',
  operador: 'bg-chart-3/15 text-chart-3 border-chart-3/30',
  cliente: 'bg-muted text-muted-foreground border-border',
};

const STATUS_COLORS: Record<StatusUsuario, string> = {
  ativo: 'bg-chart-2/15 text-chart-2',
  inativo: 'bg-muted text-muted-foreground',
  bloqueado: 'bg-destructive/15 text-destructive',
};

export default function AdminUsuarios() {
  const empresaId = useEmpresaId();
  const { profile: currentUser } = useAuth();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState<string>('todos');

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editProfile, setEditProfile] = useState<ProfileRow | null>(null);
  const [editNome, setEditNome] = useState('');
  const [editTipo, setEditTipo] = useState<TipoUsuario>('cliente');
  const [editStatus, setEditStatus] = useState<StatusUsuario>('ativo');
  const [saving, setSaving] = useState(false);

  const fetchProfiles = async () => {
    if (!empresaId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('empresa_id', empresaId)
      .order('created_at', { ascending: false });

    if (!error && data) setProfiles(data as ProfileRow[]);
    setLoading(false);
  };

  useEffect(() => { fetchProfiles(); }, [empresaId]);

  const filtered = profiles.filter((p) => {
    const matchSearch = !search || p.nome.toLowerCase().includes(search.toLowerCase()) || (p.email || '').toLowerCase().includes(search.toLowerCase());
    const matchRole = filterRole === 'todos' || p.tipo_usuario === filterRole;
    return matchSearch && matchRole;
  });

  const openEdit = (p: ProfileRow) => {
    setEditProfile(p);
    setEditNome(p.nome);
    setEditTipo(p.tipo_usuario);
    setEditStatus(p.status);
    setEditOpen(true);
  };

  const handleSave = async () => {
    if (!editProfile) return;
    setSaving(true);

    const { error } = await supabase
      .from('profiles')
      .update({ nome: editNome, tipo_usuario: editTipo, status: editStatus })
      .eq('id', editProfile.id);

    if (error) {
      toast.error('Erro ao salvar: ' + error.message);
    } else {
      toast.success('Usuário atualizado');
      setEditOpen(false);
      fetchProfiles();
    }
    setSaving(false);
  };

  const kpis = {
    total: profiles.length,
    ativos: profiles.filter(p => p.status === 'ativo').length,
    admins: profiles.filter(p => p.tipo_usuario === 'admin' || p.tipo_usuario === 'dev').length,
  };

  return (
    <div className="p-4 md:p-6 space-y-6 overflow-x-hidden pb-24 md:pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-foreground">Gestão de Usuários</h1>
          <p className="text-sm text-muted-foreground">Gerencie perfis e permissões da equipe</p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-4 text-center">
          <Users className="h-5 w-5 mx-auto text-primary mb-1" />
          <p className="text-2xl font-bold text-foreground">{kpis.total}</p>
          <p className="text-xs text-muted-foreground">Total</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <ShieldCheck className="h-5 w-5 mx-auto text-chart-2 mb-1" />
          <p className="text-2xl font-bold text-foreground">{kpis.ativos}</p>
          <p className="text-xs text-muted-foreground">Ativos</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <Shield className="h-5 w-5 mx-auto text-chart-4 mb-1" />
          <p className="text-2xl font-bold text-foreground">{kpis.admins}</p>
          <p className="text-xs text-muted-foreground">Admins</p>
        </CardContent></Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por nome ou email..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterRole} onValueChange={setFilterRole}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="operador">Operador</SelectItem>
            <SelectItem value="tecnico">Técnico</SelectItem>
            <SelectItem value="cliente">Cliente</SelectItem>
            <SelectItem value="dev">Dev</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table (desktop) / Cards (mobile) */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">Nenhum usuário encontrado</div>
      ) : (
        <>
          {/* Desktop */}
          <div className="hidden md:block">
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Perfil</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.nome || '—'}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">{p.email || '—'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={ROLE_COLORS[p.tipo_usuario]}>{ROLE_LABELS[p.tipo_usuario]}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={STATUS_COLORS[p.status]}>{p.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => openEdit(p)}>Editar</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </div>

          {/* Mobile */}
          <div className="md:hidden space-y-3">
            {filtered.map((p) => (
              <Card key={p.id} className="cursor-pointer active:scale-[0.98] transition-transform" onClick={() => openEdit(p)}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-foreground">{p.nome || '—'}</span>
                    <Badge variant="outline" className={ROLE_COLORS[p.tipo_usuario]}>{ROLE_LABELS[p.tipo_usuario]}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">{p.email || '—'}</p>
                  <div className="mt-2">
                    <Badge variant="secondary" className={STATUS_COLORS[p.status]}>{p.status}</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar Usuário</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome</Label>
              <Input value={editNome} onChange={(e) => setEditNome(e.target.value)} />
            </div>
            <div>
              <Label>Email</Label>
              <Input value={editProfile?.email || ''} disabled className="opacity-60" />
            </div>
            <div>
              <Label>Perfil de Acesso</Label>
              <Select value={editTipo} onValueChange={(v) => setEditTipo(v as TipoUsuario)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="operador">Operador</SelectItem>
                  <SelectItem value="tecnico">Técnico</SelectItem>
                  <SelectItem value="cliente">Cliente</SelectItem>
                  {currentUser?.tipo_usuario === 'dev' && <SelectItem value="dev">Dev</SelectItem>}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={editStatus} onValueChange={(v) => setEditStatus(v as StatusUsuario)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ativo">Ativo</SelectItem>
                  <SelectItem value="inativo">Inativo</SelectItem>
                  <SelectItem value="bloqueado">Bloqueado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Salvando...' : 'Salvar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
