import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured && supabase))

  const fetchProfile = useCallback(async (userId, { silent = false } = {}) => {
    if (!supabase || !userId) {
      setProfile(null)
      setLoading(false)
      return null
    }

    if (!silent) {
      setLoading(true)
    }

    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      console.error('OpsDesk: failed to load user profile', error)
      // Keep any previously loaded profile on a transient refresh failure.
    } else {
      setProfile(data ?? null)
    }

    setLoading(false)
    return data ?? null
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined
    }

    let isMounted = true

    const loadInitialSession = async () => {
      const { data, error } = await supabase.auth.getSession()

      if (!isMounted) {
        return
      }

      if (error) {
        console.error('OpsDesk: failed to get session', error)
        setLoading(false)
        return
      }

      const nextSession = data.session ?? null
      setSession(nextSession)
      setUser(nextSession?.user ?? null)

      if (nextSession?.user) {
        await fetchProfile(nextSession.user.id)
      } else {
        setProfile(null)
        setLoading(false)
      }
    }

    loadInitialSession()

    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) {
        return
      }

      setSession(nextSession)
      setUser(nextSession?.user ?? null)

      if (nextSession?.user) {
        // Defer the profile query so it does not run inside Supabase's auth lock.
        const silent = event === 'TOKEN_REFRESHED'
        setTimeout(() => {
          if (isMounted) {
            fetchProfile(nextSession.user.id, { silent })
          }
        }, 0)
      } else {
        setProfile(null)
        setLoading(false)
      }
    })

    return () => {
      isMounted = false
      authListener.subscription.unsubscribe()
    }
  }, [fetchProfile])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) {
      return {
        data: null,
        error: new Error('Supabase is not configured.'),
      }
    }

    return supabase.auth.signInWithPassword({ email, password })
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) {
      setSession(null)
      setUser(null)
      setProfile(null)
      setLoading(false)
      return { error: null }
    }

    const { error } = await supabase.auth.signOut()

    if (!error) {
      setSession(null)
      setUser(null)
      setProfile(null)
      setLoading(false)
    }

    return { error }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!supabase) {
      setLoading(false)
      return null
    }

    let currentUser = user

    if (!currentUser) {
      const { data, error } = await supabase.auth.getUser()

      if (error) {
        console.error('OpsDesk: failed to get user', error)
        setProfile(null)
        setLoading(false)
        return null
      }

      currentUser = data.user ?? null
      setUser(currentUser)
    }

    if (!currentUser) {
      setProfile(null)
      setLoading(false)
      return null
    }

    return fetchProfile(currentUser.id)
  }, [fetchProfile, user])

  const value = {
    session,
    user,
    profile,
    loading,
    signIn,
    signOut,
    refreshProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}
