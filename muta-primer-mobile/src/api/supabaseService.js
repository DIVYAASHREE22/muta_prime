import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

// Supabase configuration
const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://gayldntzaikcvdzsqcqe.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_HnIeR3vqeEwfbGcpmm9EIA_032aNZ5_';

export const isSupabaseConfigured = () => {
  return (
    SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes('YOUR_SUPABASE_PROJECT_ID') &&
    !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY')
  );
};

export const supabase = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

/**
 * Records a user login into the Supabase database.
 * If the user does not exist, a new profile is created.
 * If the user already exists, their last login timestamp is updated.
 */
export const recordUserLogin = async ({
  email,
  name,
  picture,
  role = 'Research Scientist',
  organization = 'Genomics Lab',
  provider = 'google', // 'google' | 'email' | 'guest'
}) => {
  if (!email) return null;

  if (!isSupabaseConfigured() || !supabase) {
    console.log('[Supabase] Credentials not yet configured. Skipping remote database recording.');
    return null;
  }

  const cleanEmail = email.toLowerCase().trim();
  const now = new Date().toISOString();
  const userAgent = typeof window !== 'undefined' ? window.navigator?.userAgent : Platform.OS;

  try {
    // 1. Check if user already exists
    const { data: existingUser, error: fetchErr } = await supabase
      .from('app_users')
      .select('*')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (fetchErr && fetchErr.code !== 'PGRST116') {
      console.warn('[Supabase] Error checking existing user:', fetchErr.message);
    }

    let savedUser = null;

    if (existingUser) {
      // 2a. Update existing user's login timestamp and count
      const { data: updated, error: updateErr } = await supabase
        .from('app_users')
        .update({
          name: name || existingUser.name,
          avatar_url: picture || existingUser.avatar_url,
          last_login_at: now,
          login_count: (existingUser.login_count || 1) + 1,
          provider: provider,
        })
        .eq('email', cleanEmail)
        .select()
        .single();

      if (updateErr) {
        console.warn('[Supabase] Failed to update user:', updateErr.message);
      } else {
        savedUser = updated;
      }
    } else {
      // 2b. Insert new user profile
      const { data: inserted, error: insertErr } = await supabase
        .from('app_users')
        .insert([
          {
            email: cleanEmail,
            name: name || cleanEmail.split('@')[0],
            avatar_url: picture || null,
            role: role || 'Research Scientist',
            organization: organization || 'Genomics Lab',
            provider: provider,
            created_at: now,
            last_login_at: now,
            login_count: 1,
          },
        ])
        .select()
        .single();

      if (insertErr) {
        console.warn('[Supabase] Failed to insert new user:', insertErr.message);
      } else {
        savedUser = inserted;
      }
    }

    // 3. Record session in login_history table
    try {
      await supabase.from('login_history').insert([
        {
          email: cleanEmail,
          provider: provider,
          logged_in_at: now,
          user_agent: userAgent || 'Web/Mobile',
        },
      ]);
    } catch (histErr) {
      console.warn('[Supabase] Failed to record login history:', histErr);
    }

    return savedUser;
  } catch (err) {
    console.error('[Supabase] recordUserLogin unexpected error:', err);
    return null;
  }
};
