import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  Image,
} from 'react-native';
import { colors } from '../theme/colors';
import { authService } from '../api/authService';
import { recordUserLogin } from '../api/supabaseService';
import { Ionicons } from '@expo/vector-icons';
import { GoogleLogo } from '../components/GoogleLogo';

export const GOOGLE_CLIENT_ID = '1046570430011-k6d1agdh6mdtml3khfnptqn39akjb18s.apps.googleusercontent.com';

export const AuthScreen = ({ onLoginSuccess }) => {
  const [isSignup, setIsSignup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [organization, setOrganization] = useState('');
  const [role, setRole] = useState('Bioinformatician');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Error Banner State
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [googleRendered, setGoogleRendered] = useState(false);

  const roles = ['Bioinformatician', 'Research Scientist', 'Molecular Biologist', 'Geneticist'];

  const validateEmail = (val) => {
    return String(val)
      .toLowerCase()
      .match(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/);
  };

  // Check for OAuth redirect hash on Web
  React.useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const hash = window.location.hash;
      if (hash && hash.includes('access_token=')) {
        const params = new URLSearchParams(hash.replace('#', '?'));
        const accessToken = params.get('access_token');
        if (accessToken) {
          window.history.replaceState(null, '', window.location.pathname);
          fetchGoogleProfile(accessToken);
        }
      }
    }
  }, []);

  const fetchGoogleProfile = async (accessToken) => {
    setGoogleLoading(true);
    setErrorMessage('');
    try {
      const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const googleProfile = await infoRes.json();

      if (googleProfile && (googleProfile.email || googleProfile.sub)) {
        const verifiedUser = {
          id: googleProfile.sub || 'google-user',
          email: googleProfile.email,
          name: googleProfile.name || googleProfile.email.split('@')[0],
          picture: googleProfile.picture || null,
          role: 'Researcher',
          organization: 'Genomics Lab',
        };

        authService.setActiveUser(verifiedUser);

        // Record in Supabase database
        recordUserLogin({
          email: verifiedUser.email,
          name: verifiedUser.name,
          picture: verifiedUser.picture,
          role: verifiedUser.role,
          organization: verifiedUser.organization,
          provider: 'google',
        }).catch(() => {});

        setSuccessMessage(`Welcome, ${verifiedUser.name}!`);
        onLoginSuccess && onLoginSuccess(verifiedUser);
      } else {
        setErrorMessage('Unable to retrieve Google profile information.');
      }
    } catch (e) {
      setErrorMessage(`Failed to verify Google profile: ${e.message}`);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleSignIn = () => {
    setErrorMessage('');
    setSuccessMessage('');

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      setGoogleLoading(true);
      const redirectUri = window.location.origin;
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${GOOGLE_CLIENT_ID}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&response_type=token&scope=email%20profile%20openid&prompt=select_account`;

      // Open standard Google OAuth popup window
      const width = 500;
      const height = 620;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;

      let popup = null;
      try {
        popup = window.open(
          authUrl,
          'GoogleSignIn',
          `width=${width},height=${height},left=${left},top=${top},status=no,toolbar=no,menubar=no`
        );
      } catch (err) {
        console.warn('Popup blocked, falling back to redirect:', err);
      }

      if (!popup || popup.closed || typeof popup.closed === 'undefined') {
        // Direct redirect if popup blocked
        window.location.href = authUrl;
        return;
      }

      // Check popup periodically for access token
      const pollTimer = setInterval(() => {
        try {
          if (!popup || popup.closed) {
            clearInterval(pollTimer);
            setGoogleLoading(false);
            return;
          }
          const popupUrl = popup.location.href;
          if (popupUrl && popupUrl.includes('access_token=')) {
            clearInterval(pollTimer);
            const hash = popup.location.hash || popupUrl.substring(popupUrl.indexOf('#'));
            popup.close();
            const params = new URLSearchParams(hash.replace('#', '?'));
            const accessToken = params.get('access_token');
            if (accessToken) {
              fetchGoogleProfile(accessToken);
            }
          }
        } catch (crossOriginErr) {
          // Normal cross-origin exception while on accounts.google.com
        }
      }, 500);
      return;
    }

    Alert.alert('Google Sign-In', 'Google Sign-In is available in the web browser.');
  };

  const handleSubmit = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    const trimmedEmail = email.trim();

    // Field Validations
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email or username.');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    if (isSignup) {
      if (!name.trim()) {
        setErrorMessage('Full name is required to create an account.');
        return;
      }
      if (!validateEmail(trimmedEmail)) {
        setErrorMessage('Please enter a valid email address (e.g., scientist@lab.org).');
        return;
      }
      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match. Please verify and re-enter.');
        return;
      }
      if (!agreeTerms) {
        setErrorMessage('You must accept the Terms of Use and Privacy Policy to proceed.');
        return;
      }
    }

    setLoading(true);
    try {
      if (isSignup) {
        await authService.signup({
          name: name.trim(),
          email: trimmedEmail,
          password,
          confirmPassword,
          organization: organization.trim(),
          role,
        });
        setSuccessMessage('Account created successfully! Logging you in...');
      }

      const res = await authService.login(trimmedEmail, password);
      if (res && res.user) {
        recordUserLogin({
          email: res.user.email,
          name: res.user.name,
          role: res.user.role,
          organization: res.user.organization,
          provider: 'email',
        }).catch(() => {});
        onLoginSuccess && onLoginSuccess(res.user);
      } else {
        setErrorMessage('Login failed: invalid response from server.');
      }
    } catch (err) {
      const msg = err.message || 'Unable to authenticate. Please check your backend connection.';
      setErrorMessage(msg);
      if (Platform.OS !== 'web') {
        Alert.alert('Authentication Error', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Brand Header */}
      <View style={styles.header}>
        <View style={styles.logoBadge}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.brandLogo}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.title}>{isSignup ? 'Create Account' : 'Welcome to Muta-Primer'}</Text>
        <Text style={styles.subtitle}>
          {isSignup
            ? 'Join the Mutation-Aware PCR Primer Design Platform'
            : 'Sign in to access mutation-aware genomic PCR primer analyses'}
        </Text>
      </View>

      {/* Top Mode Segment Switcher: Sign In | Create Account */}
      <View style={styles.modeTabsContainer}>
        <Pressable
          onPress={() => {
            setIsSignup(false);
            setErrorMessage('');
            setSuccessMessage('');
          }}
          style={[styles.modeTab, !isSignup && styles.modeTabActive]}
        >
          <Text style={[styles.modeTabText, !isSignup && styles.modeTabTextActive]}>
            Sign In
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setIsSignup(true);
            setErrorMessage('');
            setSuccessMessage('');
          }}
          style={[styles.modeTab, isSignup && styles.modeTabActive]}
        >
          <Text style={[styles.modeTabText, isSignup && styles.modeTabTextActive]}>
            Create Account
          </Text>
        </Pressable>
      </View>

      {/* Error / Success Feedback Banners */}
      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color={colors.danger} />
          <Text style={styles.errorBannerText}>{errorMessage}</Text>
        </View>
      ) : null}

      {successMessage ? (
        <View style={styles.successBanner}>
          <Ionicons name="checkmark-circle" size={18} color={colors.success} />
          <Text style={styles.successBannerText}>{successMessage}</Text>
        </View>
      ) : null}

      {/* Google Sign-In Container */}
      <View style={styles.googleContainer}>
        <Pressable
          onPress={handleGoogleSignIn}
          disabled={googleLoading || loading}
          style={({ pressed }) => [styles.googleBtn, pressed && { opacity: 0.8 }, Platform.OS === 'web' && { cursor: 'pointer' }]}
        >
          {googleLoading ? (
            <ActivityIndicator color={colors.textPrimary} size="small" />
          ) : (
            <View style={styles.googleBtnContent}>
              <View style={styles.googleIconCircle}>
                <GoogleLogo size={20} />
              </View>
              <Text style={styles.googleBtnText}>Continue with Google</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* Divider */}
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>OR WITH EMAIL</Text>
        <View style={styles.dividerLine} />
      </View>

      {/* Full Name Field (Sign Up Only) */}
      {isSignup ? (
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Full Name *</Text>
          <View style={styles.inputWrapper}>
            <Ionicons name="person-outline" size={18} color={colors.primary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="e.g. Dr. Jane Smith"
              placeholderTextColor={colors.textPlaceholder}
              value={name}
              onChangeText={(text) => {
                setName(text);
                if (errorMessage) setErrorMessage('');
              }}
            />
          </View>
        </View>
      ) : null}

      {/* Email / Username Field */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>{isSignup ? 'Email Address *' : 'Email or Username *'}</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="mail-outline" size={18} color={colors.primary} style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder={isSignup ? 'scientist@institution.org' : 'scientist@institution.org or username'}
            placeholderTextColor={colors.textPlaceholder}
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (errorMessage) setErrorMessage('');
            }}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>
      </View>

      {/* Organization & Role Fields (Sign Up Only) */}
      {isSignup ? (
        <>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Organization / Lab (Optional)</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="business-outline" size={18} color={colors.primary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="e.g. Simats Bio Lab / Harvard"
                placeholderTextColor={colors.textPlaceholder}
                value={organization}
                onChangeText={setOrganization}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Scientific Role</Text>
            <View style={styles.roleRow}>
              {roles.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setRole(r)}
                  style={[styles.roleChip, role === r && styles.roleChipActive]}
                >
                  <Text style={[styles.roleChipText, role === r && styles.roleChipTextActive]}>{r}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </>
      ) : null}

      {/* Password Field */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Password *</Text>
        <View style={styles.inputWrapper}>
          <Ionicons name="lock-closed-outline" size={18} color={colors.primary} style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            placeholderTextColor={colors.textPlaceholder}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (errorMessage) setErrorMessage('');
            }}
            secureTextEntry={!showPassword}
          />
          <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
            <Ionicons
              name={showPassword ? 'eye-outline' : 'eye-off-outline'}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      {/* Confirm Password Field (Sign Up Only) */}
      {isSignup ? (
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Confirm Password *</Text>
          <View style={styles.inputWrapper}>
            <Ionicons name="lock-closed-outline" size={18} color={colors.primary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor={colors.textPlaceholder}
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (errorMessage) setErrorMessage('');
              }}
              secureTextEntry={!showConfirmPassword}
            />
            <Pressable onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeBtn}>
              <Ionicons
                name={showConfirmPassword ? 'eye-outline' : 'eye-off-outline'}
                size={18}
                color={colors.textSecondary}
              />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Terms & Conditions Checkbox (Sign Up Only) */}
      {isSignup ? (
        <Pressable onPress={() => setAgreeTerms(!agreeTerms)} style={styles.checkboxRow}>
          <Ionicons
            name={agreeTerms ? 'checkbox' : 'square-outline'}
            size={20}
            color={colors.primary}
          />
          <Text style={styles.checkboxText}>
            I agree to the <Text style={styles.linkText}>Terms of Use</Text> and{' '}
            <Text style={styles.linkText}>Genomic Research Privacy Policy</Text>
          </Text>
        </Pressable>
      ) : null}

      {/* Primary Action Button */}
      <Pressable onPress={handleSubmit} disabled={loading} style={styles.submitBtn}>
        {loading ? (
          <ActivityIndicator color="#080D17" />
        ) : (
          <Text style={styles.submitBtnText}>{isSignup ? 'Create Account' : 'Sign In'}</Text>
        )}
      </Pressable>

      {/* Switch between Login and Sign Up */}
      <Pressable
        onPress={() => {
          setIsSignup(!isSignup);
          setErrorMessage('');
          setSuccessMessage('');
        }}
        style={styles.switchBtn}
      >
        <Text style={styles.switchText}>
          {isSignup ? 'Already have an account? ' : "Don't have an account? "}
          <Text style={styles.switchTextHighlight}>
            {isSignup ? 'Sign In' : 'Create a new account'}
          </Text>
        </Text>
      </Pressable>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 24,
    paddingTop: 40,
    paddingBottom: 40,
    justifyContent: 'center',
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 176, 0.3)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  brandLogo: {
    width: 54,
    height: 54,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 320,
  },
  modeTabsContainer: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundInput,
    borderRadius: 25,
    padding: 4,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
  },
  modeTabActive: {
    backgroundColor: colors.primary,
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modeTabTextActive: {
    color: '#080D17',
    fontWeight: '800',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  errorBannerText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 12,
    lineHeight: 16,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  successBannerText: {
    flex: 1,
    color: '#6EE7B7',
    fontSize: 12,
    lineHeight: 16,
  },
  googleContainer: {
    position: 'relative',
    width: '100%',
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBtn: {
    width: '100%',
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 9999,
  },
  googleBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  googleBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12,
    marginBottom: 18,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundInput,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: 48,
    color: colors.textPrimary,
    fontSize: 14,
  },
  eyeBtn: {
    padding: 8,
  },
  roleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.backgroundInput,
    borderWidth: 1,
    borderColor: colors.border,
  },
  roleChipActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  roleChipText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  roleChipTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 10,
  },
  checkboxText: {
    color: colors.textSecondary,
    fontSize: 12,
    flex: 1,
    lineHeight: 16,
  },
  linkText: {
    color: colors.primary,
    fontWeight: '600',
  },
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: 25,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  submitBtnText: {
    color: '#080D17',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 212, 180, 0.08)',
    borderWidth: 1,
    borderColor: '#00D4B4',
    borderRadius: 24,
    height: 48,
    gap: 10,
    marginTop: 12,
  },
  demoBtnText: {
    color: '#00D4B4',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  switchBtn: {
    marginTop: 20,
    alignItems: 'center',
    padding: 10,
  },
  switchText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  switchTextHighlight: {
    color: colors.primary,
    fontWeight: '700',
  },
});
