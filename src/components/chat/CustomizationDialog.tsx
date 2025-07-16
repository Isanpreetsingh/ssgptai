import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { X, RotateCcw } from 'lucide-react';
import { useCustomization, CustomizationSettings } from '@/contexts/CustomizationContext';
import { cn } from '@/lib/utils';

interface CustomizationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const availableTraits = [
  'Chatty',
  'Witty', 
  'Straight shooting',
  'Encouraging',
  'Gen Z',
  'Skeptical',
  'Traditional',
  'Forward thinking',
  'Poetic',
  'Professional',
  'Friendly',
  'Technical'
];

export const CustomizationDialog: React.FC<CustomizationDialogProps> = ({
  open,
  onOpenChange,
}) => {
  console.log('CustomizationDialog rendering, about to call useCustomization');
  const { settings, updateSettings, resetSettings } = useCustomization();
  console.log('CustomizationDialog got settings:', settings);
  const [localSettings, setLocalSettings] = useState<CustomizationSettings>(settings);

  // Update local settings when dialog opens
  React.useEffect(() => {
    if (open) {
      setLocalSettings(settings);
    }
  }, [open, settings]);

  const handleTraitToggle = (trait: string) => {
    setLocalSettings(prev => ({
      ...prev,
      traits: prev.traits.includes(trait)
        ? prev.traits.filter(t => t !== trait)
        : [...prev.traits, trait]
    }));
  };

  const handleSave = () => {
    updateSettings(localSettings);
    onOpenChange(false);
  };

  const handleCancel = () => {
    setLocalSettings(settings);
    onOpenChange(false);
  };

  const handleReset = () => {
    resetSettings();
    setLocalSettings({
      nickname: '',
      profession: '',
      traits: [],
      enableForNewChats: true,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-semibold">
              Customize SSGPT
            </DialogTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Introduce yourself to get better, more personalized responses
          </p>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Nickname */}
          <div className="space-y-2">
            <Label htmlFor="nickname" className="text-base font-medium">
              What should SSGPT call you?
            </Label>
            <Input
              id="nickname"
              placeholder="Nickname"
              value={localSettings.nickname}
              onChange={(e) => setLocalSettings(prev => ({ ...prev, nickname: e.target.value }))}
              className="text-base"
            />
          </div>

          {/* Profession */}
          <div className="space-y-2">
            <Label htmlFor="profession" className="text-base font-medium">
              What do you do?
            </Label>
            <Input
              id="profession"
              placeholder="e.g., Software Developer, Designer, Student"
              value={localSettings.profession}
              onChange={(e) => setLocalSettings(prev => ({ ...prev, profession: e.target.value }))}
              className="text-base"
            />
          </div>

          {/* Traits */}
          <div className="space-y-3">
            <Label className="text-base font-medium">
              What traits should SSGPT have?
            </Label>
            <Textarea
              placeholder="Describe or select traits"
              className="min-h-[80px] text-base"
              value={localSettings.traits.join(', ')}
              onChange={(e) => {
                const traits = e.target.value.split(',').map(t => t.trim()).filter(Boolean);
                setLocalSettings(prev => ({ ...prev, traits }));
              }}
            />
            
            {/* Trait Badges */}
            <div className="flex flex-wrap gap-2">
              {availableTraits.map((trait) => (
                <Badge
                  key={trait}
                  variant={localSettings.traits.includes(trait) ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer transition-all",
                    localSettings.traits.includes(trait)
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-primary/10"
                  )}
                  onClick={() => handleTraitToggle(trait)}
                >
                  {localSettings.traits.includes(trait) && (
                    <X className="h-3 w-3 mr-1" />
                  )}
                  {trait}
                </Badge>
              ))}
            </div>
          </div>

          {/* Enable for new chats */}
          <div className="flex items-center justify-between p-4 border border-border rounded-lg">
            <div className="space-y-1">
              <Label htmlFor="enable-new-chats" className="text-base font-medium">
                Enable for new chats
              </Label>
              <p className="text-sm text-muted-foreground">
                Apply these settings to all new conversations
              </p>
            </div>
            <Switch
              id="enable-new-chats"
              checked={localSettings.enableForNewChats}
              onCheckedChange={(checked) => 
                setLocalSettings(prev => ({ ...prev, enableForNewChats: checked }))
              }
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-border">
          <Button
            variant="outline"
            onClick={handleReset}
            className="flex items-center gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
          
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button onClick={handleSave}>
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};