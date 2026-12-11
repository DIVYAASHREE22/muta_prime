import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { colors } from './src/theme/colors';
import { AuthScreen } from './src/screens/AuthScreen';
import { TabNavigator } from './src/navigation/TabNavigator';
import { authService } from './src/api/authService';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);

  const [currentJob, setCurrentJob] = useState({
    id: 1,
    name: 'My Analysis',
    sequence: 'ATGCGTACGTTAGCTAGCTAGCTAGCGAGCTAGCTAGC',
    primerCount: 20,
  });

  const [selectedPrimer, setSelectedPrimer] = useState({
    id: 1,
    sequence: 'ATGCGTACGTTAGCTAGCTAGCTA',
    robustness_score: 100,
    gc_percent: 45.8,
    tm: 70.0,
  });

  // Require explicit login so the Login / Register screen is always the initial landing page
  // Users stay logged in during the active session and return to Login upon Sign Out or browser restart

  const customDarkTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      background: colors.background,
      card: colors.backgroundCard,
      text: colors.textPrimary,
      border: colors.border,
      primary: colors.primary,
    },
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={colors.background} />
      {currentUser ? (
        <NavigationContainer theme={customDarkTheme}>
          <TabNavigator
            currentUser={currentUser}
            currentJob={currentJob}
            onJobCreated={(job) => {
              setCurrentJob(job);
            }}
            selectedPrimer={selectedPrimer}
            onSelectPrimer={(primer) => {
              setSelectedPrimer(primer);
            }}
            onLogout={() => setCurrentUser(null)}
          />
        </NavigationContainer>
      ) : (
        <AuthScreen onLoginSuccess={(user) => setCurrentUser(user)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
