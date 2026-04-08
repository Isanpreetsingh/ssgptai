import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, Camera, Loader2, Save, User, Mail, Calendar, LogOut, Trophy, Copy, Share2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Footer } from '@/components/layout/Footer';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { Switch } from '@/components/ui/switch';
import { RankBadge } from '@/components/chat/RankBadge';
import { useRankPoints } from '@/hooks/useRankPoints';
import { useReferral } from '@/hooks/useReferral';
import { getProgressToNextRank } from '@/lib/ranks';
import { Progress } from '@/components/ui/progress';

const Profile: React.FC = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [email, setEmail] = useState('');
  const [createdAt, setCreatedAt] = useState('');
  const [uploading, setUploading] = useState(false);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);
  const { points } = useRankPoints();
  const { stats: referralStats, getReferralLink } = useReferral();

  useEffect(() => {
    if (!user) return;
    const fetchProfile = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, avatar_url, email, created_at')
        .eq('user_id', user.id)
        .maybeSingle();

      if (data) {
        setFullName(data.full_name || '');
        setAvatarUrl(data.avatar_url || '');
        setEmail(data.email || user.email || '');
        setCreatedAt(data.created_at);
        setShowOnLeaderboard((data as any).show_on_leaderboard ?? true);
      } else {
        setEmail(user.email || '');
      }
      setLoading(false);
    };
    fetchProfile();
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), avatar_url: avatarUrl.trim(), show_on_leaderboard: showOnLeaderboard } as any)
      .eq('user_id', user.id);

    if (error) {
      toast.error('Failed to update profile');
    } else {
      toast.success('Profile updated successfully!');
    }
    setSaving(false);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be under 2MB');
      return;
    }

    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file');
      return;
    }

    setUploading(true);
    try {
      // Convert to base64 data URL for simplicity (no storage bucket needed)
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarUrl(reader.result as string);
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch {
      toast.error('Failed to upload image');
      setUploading(false);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || '?';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      {/* Premium ambient glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute w-[600px] h-[600px] rounded-full blur-[150px] opacity-[0.07] dark:opacity-[0.12]" style={{ background: 'radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)', top: '-15%', right: '-10%' }} />
        <div className="absolute w-[500px] h-[500px] rounded-full blur-[120px] opacity-[0.05] dark:opacity-[0.08]" style={{ background: 'radial-gradient(circle, hsl(270 80% 62%) 0%, transparent 70%)', bottom: '-10%', left: '-10%' }} />
        <div className="absolute inset-0 opacity-[0.02] dark:opacity-[0.04]" style={{ backgroundImage: 'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>
      <header className="border-b border-border/30 bg-background/60 backdrop-blur-2xl sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2">
              <img
                src="/lovable-uploads/c4ee2b98-0269-4542-95ca-f0feb5336bb8.png"
                alt="SSGPT Logo"
                className="w-7 h-7 rounded-full"
              />
              <span className="font-semibold bg-gradient-primary bg-clip-text text-transparent">SSGPT</span>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8 sm:py-12">
        <h1 className="text-3xl sm:text-4xl font-bold mb-8 bg-gradient-primary bg-clip-text text-transparent">
          Your Profile
        </h1>

        <div className="space-y-6">
          {/* Avatar Section */}
          <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-lg">Profile Picture</CardTitle>
              <CardDescription>Click the avatar to upload a new photo</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-6">
              <div className="relative group cursor-pointer">
                <label htmlFor="avatar-upload" className="cursor-pointer">
                  <Avatar className="w-20 h-20 border-2 border-primary/30 group-hover:border-primary transition-colors">
                    <AvatarImage src={avatarUrl} alt={fullName} />
                    <AvatarFallback className="text-xl bg-primary/10 text-primary">
                      {getInitials(fullName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                    {uploading ? (
                      <Loader2 className="w-5 h-5 text-white animate-spin" />
                    ) : (
                      <Camera className="w-5 h-5 text-white" />
                    )}
                  </div>
                </label>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarUpload}
                  disabled={uploading}
                />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-foreground truncate">{fullName || 'No name set'}</p>
                <p className="text-sm text-muted-foreground truncate">{email}</p>
              </div>
            </CardContent>
          </Card>

          {/* Profile Info */}
          <Card className="border-border/20 bg-card/40 dark:bg-card/30 backdrop-blur-xl shadow-[0_0_30px_hsl(var(--primary)/0.05)]">
            <CardHeader>
              <CardTitle className="text-lg">Personal Information</CardTitle>
              <CardDescription>Update your name and view account details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="fullName" className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground" />
                  Full Name
                </Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="transition-smooth focus:shadow-chat"
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  Email
                </Label>
                <Input value={email} disabled className="opacity-60" />
                <p className="text-xs text-muted-foreground">Email cannot be changed</p>
              </div>

              {createdAt && (
                <>
                  <Separator />
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                    <span>Member since {new Date(createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Rank & Leaderboard */}
          <Card className="border-border/20 bg-card/40 dark:bg-card/30 backdrop-blur-xl shadow-[0_0_30px_hsl(var(--primary)/0.05)]">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                Your Rank
              </CardTitle>
              <CardDescription>Earn points: 5 per chat, 10 per image, 50 per video</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <RankBadge points={points} />
                <span className="text-lg font-bold">{points.toLocaleString()} pts</span>
              </div>
              <Progress value={getProgressToNextRank(points)} className="h-2" />
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-medium">Show on Public Leaderboard</Label>
                  <p className="text-xs text-muted-foreground">Display as "Anonymous Creator" when off</p>
                </div>
                <Switch checked={showOnLeaderboard} onCheckedChange={setShowOnLeaderboard} />
              </div>
            </CardContent>
          </Card>

          {/* Referral */}
          <Card className="border-border/20 bg-card/40 dark:bg-card/30 backdrop-blur-xl shadow-[0_0_30px_hsl(var(--primary)/0.05)]">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Share2 className="w-5 h-5 text-primary" />
                Savage Referrals
              </CardTitle>
              <CardDescription>Invite 3 friends → Get 1 day of Pro (stackable!)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {referralStats && (
                <>
                  <div className="flex items-center gap-2">
                    <Input value={getReferralLink()} readOnly className="text-xs font-mono" />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => {
                        navigator.clipboard.writeText(getReferralLink());
                        toast.success('Referral link copied!');
                      }}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-muted/50 p-3 text-center">
                      <p className="text-2xl font-bold">{referralStats.referral_count}</p>
                      <p className="text-[11px] text-muted-foreground">Referrals</p>
                    </div>
                    <div className="rounded-xl bg-muted/50 p-3 text-center">
                      <p className="text-2xl font-bold">{referralStats.pro_days_earned}</p>
                      <p className="text-[11px] text-muted-foreground">Pro Days Earned</p>
                    </div>
                  </div>
                  {referralStats.referral_count === 0 && (
                    <p className="text-xs text-muted-foreground text-center italic">
                      0 friends? That's embarrassing. Go find some and I'll give you Pro access. 😏
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Save Button */}
          <div className="flex justify-between items-center">
            <Button variant="destructive" onClick={signOut} size="lg">
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
            <Button onClick={handleSave} disabled={saving} size="lg">
              {saving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Profile;
