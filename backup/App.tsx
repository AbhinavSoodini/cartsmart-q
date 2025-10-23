// app/App.tsx (example)
import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import PingScreen from "./src/screens/PingScreen";
// import other screens if present...

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Ping">
        <Stack.Screen name="Ping" component={PingScreen} />
        {/* other screens */}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
