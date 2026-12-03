import React from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/ios';
import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import ExpensesListScreen from '../screens/ExpensesListScreen';
import CreateExpenseScreen from '../screens/CreateExpenseScreen';
// NUEVO
import GroupsScreen from '../screens/GroupsScreen';
import RecurringPaymentsScreen from '../screens/RecurringPaymentsScreen';
import CreateRecurringScreen from '../screens/CreateRecurringScreen';
import ProfileScreen from '../screens/ProfileScreen';
import AccountStatementScreen from '../screens/AccountStatementScreen';
import ExpenseDetailScreen from '../screens/ExpenseDetailScreen';
import ApprovalsScreen from '../screens/ApprovalsScreen';
import NombreScreen from '../screens/NombreScreen';

const Stack = createNativeStackNavigator();

// CAMBIO (iOS): tema de navegación con colores de sistema iOS
const iosTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.blue,
    background: colors.groupedBackground,
    card: colors.groupedBackground,
    text: colors.label,
    border: colors.separator,
  },
};

// Pantallas principales: título grande que se encoge al hacer scroll (Large Title de iOS)
const largeTitle: NativeStackNavigationOptions = {
  headerLargeTitle: true,
  headerLargeTitleStyle: { fontWeight: '800' },
  headerTitleStyle: { fontWeight: '700' },
  headerLargeTitleShadowVisible: false,
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.groupedBackground },
};

// Formularios: se abren como hoja modal (sheet) igual que en las apps nativas de iOS
const modalSheet: NativeStackNavigationOptions = {
  presentation: 'modal',
  headerTitleStyle: { fontWeight: '700' },
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.groupedBackground },
};

export default function AppNavigator() {
  const { user, listo } = useAuth();

  // NUEVO (mig2): mientras se revisa si hay una sesión guardada no se dibuja nada (evita un parpadeo de la bienvenida)
  if (!listo) return null;

  return (
    <NavigationContainer theme={iosTheme}>
      <Stack.Navigator screenOptions={{ headerTintColor: colors.blue, headerBackTitle: 'Atrás' }}>
        {user && !user.nombreCompleto?.trim() ? (
          // NUEVO (v8): cuenta recién creada sin nombre: primero se le pregunta cómo se llama
          <Stack.Screen name="Nombre" component={NombreScreen} options={{ headerShown: false }} />
        ) : user ? (
          <>
            {/* Inicio dibuja su propio encabezado (avatar, fecha y saludo) */}
            <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false, title: 'Inicio' }} />
            <Stack.Screen name="ExpensesList" component={ExpensesListScreen} options={{ ...largeTitle, title: 'Gastos' }} />
            <Stack.Screen name="CreateExpense" component={CreateExpenseScreen} options={{ ...modalSheet, title: 'Nuevo gasto' }} />
            <Stack.Screen name="Groups" component={GroupsScreen} options={{ ...largeTitle, title: 'Mis grupos' }} />
            <Stack.Screen name="Recurring" component={RecurringPaymentsScreen} options={{ ...largeTitle, title: 'Pagos periódicos' }} />
            <Stack.Screen name="CreateRecurring" component={CreateRecurringScreen} options={{ ...modalSheet, title: 'Nuevo pago periódico' }} />
            <Stack.Screen name="Statement" component={AccountStatementScreen} options={{ ...largeTitle, title: 'Estado de cuenta' }} />
            {/* NUEVO (registro de pagos) */}
            <Stack.Screen
              name="ExpenseDetail"
              component={ExpenseDetailScreen}
              options={{ title: 'Detalle del gasto', headerShadowVisible: false, headerStyle: { backgroundColor: colors.groupedBackground } }}
            />
            <Stack.Screen name="Approvals" component={ApprovalsScreen} options={{ ...largeTitle, title: 'Por aprobar' }} />
            {/* NUEVO (mig2): se abre al tocar tu foto en Inicio */}
            <Stack.Screen name="Profile" component={ProfileScreen} options={{ ...largeTitle, title: 'Mi perfil' }} />
          </>
        ) : (
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
