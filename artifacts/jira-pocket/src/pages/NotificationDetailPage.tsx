import { useEffect, useState } from "react";
import { useRoute, Link } from "wouter";
import { Bell, ArrowLeft, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import { formatDistanceToNow } from "date-fns";

export default function NotificationDetailPage() {
  const [, params] = useRoute("/notifications/:key");
  const key = params?.key;
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getNotifications().then(setNotifications).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const notification = notifications.find((n) => n.id === key || n.link === `/notifications/${key}`);

  return (
    <div className="p-6 lg:p-8 max-w-2xl mx-auto space-y-6">
      <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="size-4" /> Back
      </Link>
      {loading ? (
        <div className="h-40 bg-card rounded-xl border border-border animate-pulse" />
      ) : notification ? (
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center"><Bell className="size-5 text-primary" /></div>
            <div>
              <div className="font-semibold">{notification.title}</div>
              <div className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}</div>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">{notification.message}</p>
          {notification.link && !notification.link.startsWith("/notifications/") && (
            <a href={notification.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
              View in Jira <ExternalLink className="size-4" />
            </a>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <Bell className="size-10 text-muted-foreground mx-auto mb-3" />
          <div className="text-base font-semibold">Notification not found</div>
        </div>
      )}
    </div>
  );
}
