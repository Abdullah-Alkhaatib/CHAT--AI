import {
    createContext,
    ReactNode,
    useContext,
    useEffect,
    useState,
} from "react";

import { User } from "../types/auth.types";
import { refreshToken as refreshAccessToken } from "../services/auth.service";

interface AuthContextType {
    user: User | null;
    accessToken: string | null;
    isAuthenticated: boolean;
    loading: boolean;

    login: (
        user: User,
        accessToken: string,
        refreshToken: string
    ) => void;

    logout: () => void;
}

interface AuthProviderProps {
    children: ReactNode;
}

const AuthContext = createContext<
    AuthContextType | undefined
>(undefined);

export const AuthProvider = ({
    children,
}: AuthProviderProps) => {
    const [user, setUser] = useState<User | null>(null);

    const [accessToken, setAccessToken] =
        useState<string | null>(null);

    const [loading, setLoading] = useState(true);

    // ==========================================
    // Restore authentication from localStorage
    // ==========================================

    useEffect(() => {
        const restoreSession = async () => {
            try {
                localStorage.removeItem("token");

                const storedUser = localStorage.getItem("user");
                let storedAccessToken = localStorage.getItem("accessToken");
                const storedRefreshToken = localStorage.getItem("refreshToken");

                if (!storedUser || !storedAccessToken || !storedRefreshToken) {
                    throw new Error("Saved session is incomplete");
                }

                const userData = JSON.parse(storedUser) as User;
                const readExpiry = (token: string) => {
                    const encoded = token.split(".")[1];
                    if (!encoded) throw new Error("Invalid token");
                    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
                    const payload = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
                    return typeof payload.exp === "number" ? payload.exp * 1000 : 0;
                };

                if (readExpiry(storedRefreshToken) <= Date.now()) {
                    throw new Error("Refresh token expired");
                }

                if (readExpiry(storedAccessToken) <= Date.now() + 10000) {
                    const response = await refreshAccessToken(storedRefreshToken);
                    storedAccessToken = response.data.accessToken;
                    localStorage.setItem("accessToken", storedAccessToken);
                }

                setUser(userData);
                setAccessToken(storedAccessToken);
            } catch {
                localStorage.removeItem("user");
                localStorage.removeItem("accessToken");
                localStorage.removeItem("refreshToken");
                setUser(null);
                setAccessToken(null);
            } finally {
                setLoading(false);
            }
        };

        void restoreSession();
    }, []);

    // ==========================================
    // Login
    // ==========================================

    const login = (
        user: User,
        accessToken: string,
        refreshToken: string
    ) => {
        localStorage.setItem(
            "user",
            JSON.stringify(user)
        );

        localStorage.setItem(
            "accessToken",
            accessToken
        );

        localStorage.setItem(
            "refreshToken",
            refreshToken
        );

        setUser(user);
        setAccessToken(accessToken);
    };

    // ==========================================
    // Logout
    // ==========================================

    const logout = () => {
        localStorage.removeItem("user");
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("token");

        Object.keys(localStorage).forEach((key) => {
            if (key.startsWith("chat-active-id") || key.startsWith("chat-sessions")) {
                localStorage.removeItem(key);
            }
        });

        setUser(null);
        setAccessToken(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                accessToken,
                isAuthenticated:
                    !!user && !!accessToken,
                loading,
                login,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

// ==========================================
// useAuth
// ==========================================

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth must be used inside AuthProvider"
        );
    }

    return context;
};