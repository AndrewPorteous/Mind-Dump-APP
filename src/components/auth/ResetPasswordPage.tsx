import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ZenButton } from '@/components/ui/ZenButton';
import { Input } from '@/components/ui/input';
import { Lock, Loader2 } from 'lucide-react';

interface Props {
  onDone: () => void;
}

/**
 * Landing screen for the password-reset link. Supabase signs the user in from the link,
 * so all we do here is let them pick the new password.
 */
export function ResetPasswordPage({ onDone }: Props) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) setReady(!!data.session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') setReady(true);
    });
    return () => { cancelled = true; subscription.unsubscribe(); };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (password !== confirm) {
      setMessage({ type: 'error', text: 'The two passwords do not match.' });
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }
    setMessage({ type: 'success', text: 'Password updated. Taking you to sign in.' });
    setTimeout(onDone, 1200);
  };

  return (
    <div className="screen-container-scroll">
      <div className="pt-6 pb-4">
        <h1 className="text-xl font-semibold text-foreground">Set a new password</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {ready
            ? 'Choose the password you will use to sign in.'
            : 'Open the link from your email on this device, then come back to this screen.'}
        </p>
      </div>
      <form onSubmit={handleSubmit} className="flex-1 flex flex-col">
        <div className="flex-1 space-y-5">
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-foreground mb-2">New password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input id="new-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="pl-10" placeholder="At least 6 characters" autoComplete="new-password" />
            </div>
          </div>
          <div>
            <label htmlFor="confirm-password" className="block text-sm font-medium text-foreground mb-2">Repeat password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input id="confirm-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="pl-10" placeholder="Same password again" autoComplete="new-password" />
            </div>
          </div>
          {message && (
            <div className={`p-4 rounded-lg ${message.type === 'success' ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-destructive/10 text-destructive border border-destructive/20'}`}>
              <p className="text-sm">{message.text}</p>
            </div>
          )}
        </div>
        <div className="pb-8 pt-6">
          <ZenButton type="submit" disabled={loading}>
            {loading ? (<span className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Saving...</span>) : 'Save new password'}
          </ZenButton>
        </div>
      </form>
    </div>
  );
}
