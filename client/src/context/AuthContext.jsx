import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { getMe } from '../services/authService';
import { SESSION_EXPIRED_EVENT } from '../services/api';

const AuthContext = createContext(null);

const TOKEN_KEY = 'phdmusafir_token';
const USER_KEY = 'phdmusafir_user';

const toIds = (list) => (list || []).map((b) => String(b?._id || b));

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true while verifying stored session

  const saveUser = useCallback((u) => {
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
    setUser(u);
  }, []);

  // Logout — clear everything
  const logoutUser = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  // On mount, restore the stored session at once, then check it with the
  // server: a deleted account or an expired token signs the user out, and the
  // profile (join date, saved posts) is refreshed.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    const stored = localStorage.getItem(USER_KEY);

    if (token && stored) {
      try {
        setUser(JSON.parse(stored));
      } catch {
        localStorage.removeItem(USER_KEY);
      }
      getMe()
        .then((res) => {
          const me = res?.data;
          if (me) {
            saveUser({ ...me, bookmarks: toIds(me.bookmarks), blogBookmarks: toIds(me.blogBookmarks) });
          }
        })
        .catch(() => { /* a 401 is handled by the session-expired event below */ });
    }
    setLoading(false);
  }, [saveUser]);

  // The API rejected the stored token: sign out
  useEffect(() => {
    const onExpired = () => {
      if (!localStorage.getItem(TOKEN_KEY)) return;
      logoutUser();
      toast.error('Your session has ended. Please sign in again.');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [logoutUser]);

  // Called after successful login/register
  const loginUser = useCallback((userData, token) => {
    localStorage.setItem(TOKEN_KEY, token);
    saveUser({ ...userData, bookmarks: toIds(userData.bookmarks), blogBookmarks: toIds(userData.blogBookmarks) });
  }, [saveUser]);

  // Update the saved-post id lists after a bookmark toggle
  const setBookmarks = useCallback((bookmarks, blogBookmarks) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        ...(bookmarks ? { bookmarks: toIds(bookmarks) } : {}),
        ...(blogBookmarks ? { blogBookmarks: toIds(blogBookmarks) } : {}),
      };
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = {
    user,
    loading,
    isLoggedIn: !!user,
    loginUser,
    logoutUser,
    updateUser: saveUser,
    setBookmarks,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
