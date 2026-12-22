import { useEffect, useState } from 'react';
import { connectSocket, getSocket } from '../services/socketService.js';

const useSocketConnection = () => {
  const [status, setStatus] = useState('connecting');

  useEffect(() => {
    const socket = getSocket();

    const handleConnect = () => setStatus('connected');
    const handleConnecting = () => setStatus('connecting');
    const handleDisconnect = () => setStatus('disconnected');
    const handleConnectError = () => setStatus('connecting');
    const handleReconnectAttempt = () => setStatus('connecting');

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('reconnect_attempt', handleReconnectAttempt);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.io.on('reconnect', handleConnecting);

    if (socket.connected) {
      setStatus('connected');
    } else {
      setStatus('connecting');
      connectSocket();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('reconnect_attempt', handleReconnectAttempt);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.io.off('reconnect', handleConnecting);
    };
  }, []);

  return status;
};

export default useSocketConnection;
