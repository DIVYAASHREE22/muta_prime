import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import { colors } from '../theme/colors';
import { HeaderBar } from '../components/HeaderBar';
import { authService } from '../api/authService';
import { getBaseUrl, setBaseUrl } from '../api/client';
import { Ionicons } from '@expo/vector-icons';

export const ProfileScreen = ({ currentUser, onLogout }) => {
  const [profile, setProfile] = useState(currentUser || null);
  const [serverUrl, setServerUrl] = useState(getBaseUrl());
  const [editingServer, setEditingServer] = useState(false);

  useEffect(() => {
    if (currentUser?.id) {
      authService
        .getProfile(currentUser.id)
        .then(setProfile)
        .catch(() => {});
    }
  }, [currentUser]);

  const handleSaveServerUrl = () => {
    setBaseUrl(serverUrl);
    setEditingServer(false);
    Alert.alert('Server Updated', `Active backend: ${serverUrl}`);
  };

  const handleLogout = async () => {
    await authService.logout();
    onLogout && onLogout();
  };

  return (
    <View style={styles.screen}>
      <HeaderBar title="Profile & Settings" />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* User Card */}
        <View style={styles.card}>
          <View style={styles.userHeader}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={32} color={colors.primary} />
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{profile?.name || 'Dr. Divyaa Shree'}</Text>
              <Text style={styles.userEmail}>{profile?.email || 'saidivyaa6@gmail.com'}</Text>
              <View style={styles.roleBadge}>
                <Text style={styles.roleText}>{profile?.role || 'Bioinformatician'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{profile?.total_analyses ?? 22}</Text>
              <Text style={styles.statLabel}>Analyses</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{profile?.total_primers ?? 145}</Text>
              <Text style={styles.statLabel}>Primers</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{profile?.organization || 'Simats Lab'}</Text>
              <Text style={styles.statLabel}>Institution</Text>
            </View>
          </View>
        </View>

        {/* Backend Configuration Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Backend Server Configuration</Text>
          <Text style={styles.cardSub}>
            Configure the REST API endpoint used for primer calculations and simulations.
          </Text>

          {editingServer ? (
            <View style={styles.serverEditRow}>
              <TextInput
                style={styles.serverInput}
                value={serverUrl}
                onChangeText={setServerUrl}
                autoCapitalize="none"
              />
              <Pressable onPress={handleSaveServerUrl} style={styles.saveBtn}>
                <Text style={styles.saveBtnText}>Save</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.serverDisplayRow}>
              <Ionicons name="server-outline" size={18} color={colors.primary} />
              <Text style={styles.serverUrlText} numberOfLines={1}>
                {serverUrl}
              </Text>
              <Pressable onPress={() => setEditingServer(true)} style={styles.editBtn}>
                <Text style={styles.editBtnText}>Edit</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.presetRow}>
            <Pressable
              onPress={() => {
                setServerUrl('https://web-production-0ef90c.up.railway.app');
                setBaseUrl('https://web-production-0ef90c.up.railway.app');
              }}
              style={styles.presetChip}
            >
              <Text style={styles.presetText}>Railway Cloud</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setServerUrl('http://10.0.2.2:5000');
                setBaseUrl('http://10.0.2.2:5000');
              }}
              style={styles.presetChip}
            >
              <Text style={styles.presetText}>Android Local (10.0.2.2)</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setServerUrl('http://localhost:5000');
                setBaseUrl('http://localhost:5000');
              }}
              style={styles.presetChip}
            >
              <Text style={styles.presetText}>Web Local (localhost)</Text>
            </Pressable>
          </View>
        </View>

        {/* Logout Action */}
        <Pressable onPress={handleLogout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={styles.logoutBtnText}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 176, 0.4)',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  userEmail: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 6,
  },
  roleText: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 14,
  },
  statBox: {
    alignItems: 'center',
  },
  statVal: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  cardSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 12,
    lineHeight: 18,
  },
  serverDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundInput,
    padding: 10,
    borderRadius: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  serverUrlText: {
    flex: 1,
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  editBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: colors.primaryMuted,
    borderRadius: 6,
  },
  editBtnText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  serverEditRow: {
    flexDirection: 'row',
    gap: 8,
  },
  serverInput: {
    flex: 1,
    height: 40,
    backgroundColor: colors.backgroundInput,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    color: colors.textPrimary,
    paddingHorizontal: 10,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  saveBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    borderRadius: 8,
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#080D17',
    fontSize: 12,
    fontWeight: '700',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  presetChip: {
    backgroundColor: colors.backgroundCardElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.backgroundCard,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    gap: 8,
    marginTop: 8,
  },
  logoutBtnText: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
});
