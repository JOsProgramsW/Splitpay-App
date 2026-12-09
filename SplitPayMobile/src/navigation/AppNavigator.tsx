import React from 'react';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { colors, colorDeModo } from '../theme/ios';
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
import ResumenScreen from '../screens/ResumenScreen'; // NUEVO (mig3)
import { Pressy } from '../components/IOS';
import { EnlaceInvitacion } from '../components/EnlaceInvitacion'; // NUEVO (mig4)
import { BotonEncabezado } from './BotonEncabezado'; // NUEVO (mig4)
import { BlurView } from 'expo-blur';

const navegacion = createNavigationContainerRef<any>(); // NUEVO (mig4): para ir al grupo al abrir un enlace

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator(); // NUEVO (mig3)
const Pila = createNativeStackNavigator(); // NUEVO (mig3): una pila por pestaña para conservar el título grande de iOS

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

// NUEVO (mig4): pantallas que se abren encima (Mis grupos, Periódicos...): título chico y centrado,
// como en WhatsApp. El título grande queda solo en las pestañas.
const pantallaEncima: NativeStackNavigationOptions = {
  headerTitleAlign: 'center',
  headerTitleStyle: { fontWeight: '600', color: colors.label },
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.groupedBackground },
};

// NUEVO (mig4): "atrás" es solo la flecha, sin texto, y se toca fácil (44 pt)
function BotonAtras({ onPress }: { onPress: () => void }) {
  return <BotonEncabezado icono="chevron-back" etiqueta="Atrás" onPress={onPress} lado="izquierda" tamano={28} />;
}

// Formularios: se abren como hoja modal (sheet) igual que en las apps nativas de iOS
const modalSheet: NativeStackNavigationOptions = {
  presentation: 'modal',
  headerTitleStyle: { fontWeight: '700' },
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.groupedBackground },
};

// ===== NUEVO (mig3): barra de pestañas =====
// Inicio · Gastos · (+) · Resumen · Perfil. El + abre "Nuevo gasto" sin cambiar de pestaña.
// Sin grupo activo la barra se esconde: Inicio muestra la bienvenida "¿Cómo quieres empezar?".

// Cada pestaña con título grande vive en su propia pila, así se ve igual que antes
const conTitulo = (Pantalla: React.ComponentType<any>, titulo: string) =>
  function PilaDePestana() {
    return (
      <Pila.Navigator screenOptions={{ headerTintColor: colors.blue }}>
        <Pila.Screen name={`${titulo}Pila`} component={Pantalla} options={{ ...largeTitle, title: titulo }} />
      </Pila.Navigator>
    );
  };
const GastosPestana = conTitulo(ExpensesListScreen, 'Gastos');
const ResumenPestana = conTitulo(ResumenScreen, 'Resumen');
const PerfilPestana = conTitulo(ProfileScreen, 'Mi perfil');
const Vacio = () => null;

const iconos: Record<string, [React.ComponentProps<typeof Ionicons>['name'], React.ComponentProps<typeof Ionicons>['name']]> = {
  Home: ['home', 'home-outline'],
  ExpensesList: ['list', 'list-outline'],
  Resumen: ['pie-chart', 'pie-chart-outline'],
  Profile: ['person-circle', 'person-circle-outline'],
};

// Botón azul del centro: abre "Nuevo gasto" como hoja
function BotonMas({ onPress, color }: { onPress: () => void; color: string }) {
  return (
    <View style={styles.masLugar}>
      <Pressy onPress={onPress} haptic accessibilityLabel="Anotar un gasto">
        <View style={[styles.mas, { backgroundColor: color, shadowColor: color }]}>
          <Ionicons name="add" size={30} color="#FFFFFF" />
        </View>
      </Pressy>
    </View>
  );
}

function Pestanas({ navigation }: { navigation: any }) {
  const { grupoActivo, esAdmin, esPersonal } = useAuth();
  const color = colorDeModo(esPersonal); // CAMBIO (mig4): siempre azul
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        animation: 'fade',
        transitionSpec: { animation: 'timing', config: { duration: 180 } },
        tabBarActiveTintColor: color,
        tabBarInactiveTintColor: colors.secondaryLabel,
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '600' },
        tabBarBackground: () => <BlurView tint="light" intensity={35} style={StyleSheet.absoluteFill} />,
        tabBarStyle: grupoActivo ? styles.barra : { display: 'none' },
        tabBarIcon: ({ focused, color, size }) =>
          iconos[route.name] ? <Ionicons name={iconos[route.name][focused ? 0 : 1]} size={size - 1} color={color} /> : null,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Inicio' }} />
      <Tab.Screen name="ExpensesList" component={GastosPestana} options={{ title: 'Gastos' }} />
      {/* Solo quien puede anotar gastos ve el + (en un grupo, el admin) */}
      {!!grupoActivo && (
        <Tab.Screen
          name="NuevoGasto"
          component={Vacio}
          options={{ title: '', tabBarButton: () => <BotonMas color={color} onPress={() => navigation.navigate('CreateExpense', {})} /> }}
        />
      )}
      <Tab.Screen name="Resumen" component={ResumenPestana} />
      <Tab.Screen name="Profile" component={PerfilPestana} options={{ title: 'Perfil' }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { user, listo } = useAuth();

  // NUEVO (mig2): mientras se revisa si hay una sesión guardada no se dibuja nada (evita un parpadeo de la bienvenida)
  if (!listo) return null;

  return (
    <NavigationContainer theme={iosTheme} ref={navegacion}>
      <EnlaceInvitacion navegacion={navegacion} />
      <Stack.Navigator
        screenOptions={({ navigation }) => ({
          headerTintColor: colors.blue,
          headerTitleStyle: { color: colors.label },
          // CAMBIO (mig4): flecha propia en lugar de "← Atrás"
          headerBackVisible: false,
          headerLeft: navigation.canGoBack() ? () => <BotonAtras onPress={navigation.goBack} /> : undefined,
        })}
      >
        {user && !user.nombreCompleto?.trim() ? (
          // NUEVO (v8): cuenta recién creada sin nombre: primero se le pregunta cómo se llama
          <Stack.Screen name="Nombre" component={NombreScreen} options={{ headerShown: false }} />
        ) : user ? (
          <>
            {/* CAMBIO (mig3): Inicio, Gastos, Resumen y Perfil ahora son pestañas */}
            <Stack.Screen name="Tabs" component={Pestanas} options={{ headerShown: false, title: 'Inicio' }} />
            <Stack.Screen name="CreateExpense" component={CreateExpenseScreen} options={{ ...modalSheet, title: 'Nuevo gasto' }} />
            <Stack.Screen name="Groups" component={GroupsScreen} options={{ ...pantallaEncima, title: 'Info. del grupo' }} />
            <Stack.Screen name="Recurring" component={RecurringPaymentsScreen} options={{ ...pantallaEncima, title: 'Pagos periódicos' }} />
            <Stack.Screen name="CreateRecurring" component={CreateRecurringScreen} options={{ ...modalSheet, title: 'Nuevo pago periódico' }} />
            <Stack.Screen name="Statement" component={AccountStatementScreen} options={{ ...pantallaEncima, title: 'Estado de cuenta' }} />
            {/* NUEVO (registro de pagos) */}
            <Stack.Screen
              name="ExpenseDetail"
              component={ExpenseDetailScreen}
              options={{ ...pantallaEncima, title: 'Detalle del gasto' }}
            />
            <Stack.Screen name="Approvals" component={ApprovalsScreen} options={{ ...pantallaEncima, title: 'Por aprobar' }} />
            {/* NUEVO (mig3): Mi perfil cuando todavía no hay grupo (sin barra de pestañas) */}
            <Stack.Screen name="PerfilSolo" component={ProfileScreen} options={{ ...pantallaEncima, title: 'Mi perfil' }} />
          </>
        ) : (
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  barra: {
    position: 'absolute',
    backgroundColor: Platform.OS === 'android' ? 'rgba(249,249,251,0.94)' : 'transparent',
    borderTopColor: colors.separator,
    ...(Platform.OS === 'web' ? { height: 62, paddingBottom: 8 } : null),
  },
  masLugar: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mas: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginTop: -14,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.blue,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
