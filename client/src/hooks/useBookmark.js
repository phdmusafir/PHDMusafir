import { useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { toggleBookmark, toggleBlogBookmark } from '../services/authService';

/**
 * Saved state of one story or journal post for the signed-in user, and a
 * toggle that saves it to their profile through the API.
 *   kind: 'story' | 'blog'
 */
export default function useBookmark(kind, id) {
  const { user, isLoggedIn, setBookmarks } = useAuth();
  const [busy, setBusy] = useState(false);

  const list = kind === 'blog' ? user?.blogBookmarks : user?.bookmarks;
  const saved = Boolean(id && list?.some((b) => String(b?._id || b) === String(id)));

  const toggle = async (e) => {
    e?.stopPropagation?.();
    if (!isLoggedIn) {
      toast('Sign in to save this to your profile.', { icon: '🔒' });
      return;
    }
    if (busy || !id) return;
    try {
      setBusy(true);
      const res = await (kind === 'blog' ? toggleBlogBookmark(id) : toggleBookmark(id));
      if (res.success) {
        setBookmarks(res.bookmarks, res.blogBookmarks);
        toast.success(res.saved ? 'Saved to your profile' : 'Removed from your profile', { id: 'bookmark-toast' });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update your saved list');
    } finally {
      setBusy(false);
    }
  };

  return { saved, toggle, busy };
}
