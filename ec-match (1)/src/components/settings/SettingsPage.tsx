import { UserProfile } from '../../types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LogOut, Palette, User, Shield, RotateCcw } from 'lucide-react';

interface SettingsPageProps {
  profile: UserProfile | null;
  isDarkMode?: boolean;
  onLogout: () => void;
  onNavigateContact?: () => void;
  onUpdateProfile: (data: Partial<UserProfile>) => void | Promise<void>;
}

export function SettingsPage({
  profile,
  isDarkMode = false,
  onLogout,
  onNavigateContact,
  onUpdateProfile,
}: SettingsPageProps) {
  const colors = [
    { name: 'Default Navy', value: '#1e3a8a' },
    { name: 'Slate', value: '#0f172a' },
    { name: 'Blue', value: '#2563eb' },
    { name: 'Emerald', value: '#10b981' },
    { name: 'Amber', value: '#f59e0b' },
    { name: 'Rose', value: '#ef4444' },
    { name: 'Violet', value: '#7c3aed' },
  ];

  const handleColorChange = (color: string) => {
    void onUpdateProfile({ themeColor: color });
  };

  const handleResetColor = () => {
    void onUpdateProfile({ themeColor: '' });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 sm:space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-serif font-medium text-foreground">Settings</h1>
        <p className="text-sm sm:text-base text-muted-foreground">Manage your account and preferences.</p>
      </div>

      <div className="grid gap-6">
        <Card className="rounded-[28px] sm:rounded-[32px] border-border/50 bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-foreground">
              <Palette className="w-5 h-5" /> Appearance
            </CardTitle>
            <CardDescription>Customize how EC Match looks for you.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-muted rounded-2xl">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">Theme Color</p>
                <p className="text-xs text-muted-foreground">
                  Choose your primary accent color{isDarkMode ? ' (dark-mode adjusted for contrast)' : ''}.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {colors.map((color) => {
                  const isSelected = profile?.themeColor === color.value;
                  return (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => handleColorChange(color.value)}
                      aria-label={`Use ${color.name} theme color`}
                      aria-pressed={isSelected}
                      className={`w-7 h-7 rounded-full border-2 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-foreground scale-110 ring-2 ring-ring/40'
                          : 'border-white/70 dark:border-slate-700 hover:scale-110'
                      }`}
                      style={{ backgroundColor: color.value }}
                      title={color.name}
                    />
                  );
                })}
                {profile?.themeColor && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleResetColor}
                    className="h-7 px-2 text-xs gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[28px] sm:rounded-[32px] border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" /> Account
            </CardTitle>
            <CardDescription>Your Google Sign-In account information.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-muted rounded-2xl">
              <div className="space-y-0.5 min-w-0">
                <p className="text-sm font-medium text-foreground">Email Address</p>
                <p className="text-xs text-muted-foreground truncate">{profile?.email}</p>
              </div>
              <Badge variant="secondary" className="self-start sm:self-center rounded-full">
                Managed by Google
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground px-1 leading-relaxed">
              Need to delete your account and stored data?{' '}
              {onNavigateContact ? (
                <button
                  type="button"
                  onClick={onNavigateContact}
                  className="text-primary underline hover:opacity-80 cursor-pointer"
                >
                  Request deletion via our Contact page
                </button>
              ) : (
                <a href="mailto:team@ecmatch.org" className="text-primary underline">
                  Email team@ecmatch.org
                </a>
              )}
              .
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-[28px] sm:rounded-[32px] border-border/50 border-destructive/20 bg-destructive/5">
          <CardHeader>
            <CardTitle className="text-destructive flex items-center gap-2">
              <Shield className="w-5 h-5" /> Session
            </CardTitle>
            <CardDescription>Sign out of EC Match on this device.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="destructive"
              className="w-full rounded-full gap-2"
              onClick={onLogout}
            >
              <LogOut className="w-4 h-4" />
              Log Out
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
