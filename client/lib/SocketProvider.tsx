
"use client";

import useAuthStore from "@/store/authStore";
import { useEffect } from "react";
import { socket } from "./socket";

export default function SocketProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    if (!user) {
      socket.disconnect();
      return;
    }

    const token = localStorage.getItem("accessToken");

    if (!token) {
      socket.disconnect();
      return;
    }

    // Send JWT during the Socket.IO authentication handshake
    socket.auth = { token };

    socket.connect();

    const handleConnectError = () => {
      const latestToken = localStorage.getItem("accessToken");
      if (latestToken) {
        socket.auth = { token: latestToken };
      }
    };

    socket.on("connect_error", handleConnectError);

    return () => {
      socket.off("connect_error", handleConnectError);
      socket.disconnect();
    };
  }, [user]);

  return <>{children}</>;
}
