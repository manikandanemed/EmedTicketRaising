import React from 'react';
import { useAuth } from '../App';
import { PersonProfileDialog } from './ProfileDialog';

/** The signed-in user's own profile (header avatar): picture upload / remove and the notes about them. */
export default function OwnProfile({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  if (!user) return null;
  return <PersonProfileDialog id={user.userId} own onClose={onClose} />;
}
