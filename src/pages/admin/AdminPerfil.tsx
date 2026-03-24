import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { User, Mail, Shield, Building2, Save } from 'lucide-react';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  operador: 'Operador',
  tecnico: 'Técnico',
  cliente: 'Cliente',
  dev: 'Desenvolvedor',
};

export default function AdminPerfil() {
  const { profile } = useAuth();
  const [nome, setNome] = useState(profile?.nome || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || '');
  const [saving, setSaving] = useState(false);

  const initials = (profile?.nome || 'U').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ nome, avatar_url: avatarUrl || null })
      .eq('user_id', profile.user_id);

    if (error) {
      toast.error('Erro ao salvar: ' + error.message);
    } else {
      toast.success('Perfil atualizado com sucesso');
    }
    setSaving(false);
  };

  if (!profile) return null;

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-display text-foreground">Meu Perfil</h1>
        <p className="text-sm text-muted-foreground">Visualize e edite suas informações</p>
      </div>

      {/* Avatar + Info card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <Avatar className="h-20 w-20 border-2 border-primary/20">
              <AvatarImage src={avatarUrl || undefined} alt={profile.nome} />
              <AvatarFallback className="text-xl font-bold bg-primary/10 text-primary">{initials}</AvatarFallback>
            </Avatar>
            <div className="text-center sm:text-left space-y-1">
              <h2 className="text-xl font-bold text-foreground">{profile.nome}</h2>
              <div className="flex items-center gap-2 justify-center sm:justify-start text-muted-foreground text-sm">
                <Mail className="h-4 w-4" />
                <span>{profile.email}</span>
              </div>
              <div className="flex items-center gap-2 justify-center sm:justify-start">
                <Badge variant="outline" className="capitalize">
                  <Shield className="h-3 w-3 mr-1" />
                  {ROLE_LABELS[profile.tipo_usuario] || profile.tipo_usuario}
                </Badge>
                <Badge variant="secondary" className={profile.status === 'ativo' ? 'bg-chart-2/15 text-chart-2' : 'bg-destructive/15 text-destructive'}>
                  {profile.status}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Edit form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Editar Informações
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="nome">Nome</Label>
            <Input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome completo" />
          </div>
          <div>
            <Label htmlFor="avatar">URL do Avatar</Label>
            <Input id="avatar" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://exemplo.com/avatar.jpg" />
          </div>
          <div>
            <Label>Email</Label>
            <Input value={profile.email || ''} disabled className="opacity-60" />
            <p className="text-xs text-muted-foreground mt-1">O email não pode ser alterado aqui.</p>
          </div>
          <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto">
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Salvando...' : 'Salvar Alterações'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
