import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { colors } from '../theme/colors';
import { Ionicons } from '@expo/vector-icons';

import { OverviewScreen } from '../screens/OverviewScreen';
import { InputModuleScreen } from '../screens/InputModuleScreen';
import { PrimersTableScreen } from '../screens/PrimersTableScreen';
import { RobustnessScreen } from '../screens/RobustnessScreen';
import { MutationSimulatorScreen } from '../screens/MutationSimulatorScreen';
import { DimerAnalysisScreen } from '../screens/DimerAnalysisScreen';
import { StructureScreen } from '../screens/StructureScreen';
import { ProfileScreen } from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator();

export const TabNavigator = ({
  currentUser,
  currentJob,
  onJobCreated,
  selectedPrimer,
  onSelectPrimer,
  onLogout,
}) => {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#090E1A',
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 6,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="Overview"
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color} size={20} />,
        }}
      >
        {({ navigation }) => (
          <OverviewScreen
            currentUser={currentUser}
            currentJob={currentJob}
            onNavigateToDesign={() => navigation.navigate('Input')}
            onNavigateToPrimers={() => navigation.navigate('Primers')}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Input"
        options={{
          tabBarLabel: 'Design',
          tabBarIcon: ({ color, size }) => <Ionicons name="create-outline" color={color} size={20} />,
        }}
      >
        {() => (
          <InputModuleScreen
            currentUser={currentUser}
            currentJob={currentJob}
            onJobCreated={onJobCreated}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Primers"
        options={{
          tabBarLabel: 'Primers',
          tabBarIcon: ({ color, size }) => <Ionicons name="list-outline" color={color} size={20} />,
        }}
      >
        {() => (
          <PrimersTableScreen
            currentJob={currentJob}
            onSelectPrimer={onSelectPrimer}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Robustness"
        options={{
          tabBarLabel: 'Robustness',
          tabBarIcon: ({ color, size }) => <Ionicons name="analytics-outline" color={color} size={20} />,
        }}
      >
        {() => <RobustnessScreen currentJob={currentJob} />}
      </Tab.Screen>

      <Tab.Screen
        name="Mutations"
        options={{
          tabBarLabel: 'Mutation',
          tabBarIcon: ({ color, size }) => <Ionicons name="bug-outline" color={color} size={20} />,
        }}
      >
        {() => (
          <MutationSimulatorScreen
            currentJob={currentJob}
            currentUser={currentUser}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Dimers"
        options={{
          tabBarLabel: 'Dimers',
          tabBarIcon: ({ color, size }) => <Ionicons name="link-outline" color={color} size={20} />,
        }}
      >
        {() => (
          <DimerAnalysisScreen
            currentJob={currentJob}
            selectedPrimer={selectedPrimer}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Structure"
        options={{
          tabBarLabel: '2D Struct',
          tabBarIcon: ({ color, size }) => <Ionicons name="git-network-outline" color={color} size={20} />,
        }}
      >
        {() => (
          <StructureScreen
            currentJob={currentJob}
            selectedPrimer={selectedPrimer}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Profile"
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color} size={20} />,
        }}
      >
        {() => <ProfileScreen currentUser={currentUser} onLogout={onLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
};
