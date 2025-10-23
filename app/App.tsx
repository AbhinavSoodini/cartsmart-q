// App.tsx (Option B: inner independent navigation)
import React from "react";
import { NavigationContainer, NavigationIndependentTree } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import SearchScreen from "./src/screens/SearchScreen";
import PingScreen from "./src/screens/PingScreen";
import CartScreen from "./src/screens/CartScreen";
import { CartProvider } from "./src/contexts/CartContext";

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <CartProvider>
      <NavigationIndependentTree>
        <NavigationContainer>
          <Stack.Navigator initialRouteName="Search">
            <Stack.Screen name="Search" component={SearchScreen} options={{ title: "Search Products" }} />
            <Stack.Screen name="Ping" component={PingScreen} options={{ title: "Ping Backend" }} />
            <Stack.Screen name="Cart" component={CartScreen} options={{ title: "Cart" }} />
          </Stack.Navigator>
        </NavigationContainer>
      </NavigationIndependentTree>
    </CartProvider>
  );
}
