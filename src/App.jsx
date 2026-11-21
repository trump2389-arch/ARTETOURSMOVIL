import { BrowserRouter } from "react-router";
import { AppRoutes } from "@/routes/AppRoutes";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { Toaster } from "@/shared/components/ui/sonner";
export default function App() {
    return (<BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster />
      </AuthProvider>
    </BrowserRouter>);
}
