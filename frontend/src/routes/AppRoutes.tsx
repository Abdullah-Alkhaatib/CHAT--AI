import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
} from "react-router-dom";

import Home from "../pages/Home/Home";
import Login from "../pages/Login/Login";
import Register from "../pages/Register/Register";
import Chat from "../pages/Chat/Chat";

import ProtectedRoute from "./ProtectedRoute";
import { useAuth } from "../context/AuthContext";

const HomeRoute = () => {
    const { isAuthenticated, loading } = useAuth();
    if (loading) return <div className="auth-loading">Loading...</div>;
    return isAuthenticated ? <Navigate to="/chat" replace /> : <Home />;
};

const AppRoutes = () => {
    return (
        <BrowserRouter>
            <Routes>

                <Route
                    path="/"
                    element={<HomeRoute />}
                />

                <Route
                    path="/login"
                    element={<Login />}
                />

                <Route
                    path="/register"
                    element={<Register />}
                />

                <Route element={<ProtectedRoute />}>

                    <Route
                        path="/chat"
                        element={<Chat />}
                    />

                </Route>

            </Routes>
        </BrowserRouter>
    );
};

export default AppRoutes;