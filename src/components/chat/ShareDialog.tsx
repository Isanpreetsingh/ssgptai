import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Copy, Check, Link2, Loader2, Eye, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { copyToClipboard, getShareUrl } from '@/lib/sharing';

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationTitle: string;
  shareId?: string;
  viewCount?: number;
  isSharing: boolean;
  onShare: () => Promise<void>;
  onUnshare: () => Promise<void>;
}

export const ShareDialog: React.FC<ShareDialogProps> = ({
  open,
  onOpenChange,
  conversationTitle,
  shareId,
  viewCount = 0,
  isSharing,
  onShare,
  onUnshare,
}) => {
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const shareUrl = shareId ? getShareUrl(shareId) : '';

  const handleCopy = async () => {
    const success = await copyToClipboard(shareUrl);
    if (success) {
      setCopied(true);
      toast.success('Link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Failed to copy link');
    }
  };

  const handleShare = async () => {
    setIsLoading(true);
    try {
      await onShare();
      toast.success('Conversation shared successfully');
    } catch (error) {
      toast.error('Failed to share conversation');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnshare = async () => {
    setIsLoading(true);
    try {
      await onUnshare();
      toast.success('Share link removed');
      onOpenChange(false);
    } catch (error) {
      toast.error('Failed to remove share');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            Share Conversation
          </DialogTitle>
          <DialogDescription>
            {shareId
              ? 'Anyone with this link can view this conversation.'
              : 'Create a shareable link for this conversation.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label className="text-sm text-muted-foreground">Conversation</Label>
            <p className="font-medium truncate">{conversationTitle}</p>
          </div>

          {shareId ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="share-link">Share Link</Label>
                <div className="flex gap-2">
                  <Input
                    id="share-link"
                    value={shareUrl}
                    readOnly
                    className="flex-1"
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleCopy}
                    disabled={isLoading}
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <Eye className="h-4 w-4" />
                  <span>{viewCount} views</span>
                </div>
              </div>

              <Button
                variant="destructive"
                className="w-full"
                onClick={handleUnshare}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4 mr-2" />
                )}
                Stop Sharing
              </Button>
            </>
          ) : (
            <Button
              className="w-full"
              onClick={handleShare}
              disabled={isLoading || isSharing}
            >
              {isLoading || isSharing ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Link2 className="h-4 w-4 mr-2" />
              )}
              Create Share Link
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
