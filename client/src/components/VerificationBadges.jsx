import React from 'react';
import { MailCheck, PhoneCall } from 'lucide-react';
import { Badge } from './ui.jsx';

export function VerificationBadges({ isPhoneVerified, isEmailVerified }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant={isPhoneVerified ? 'success' : 'neutral'}>
        <PhoneCall className="h-3 w-3" />
        {isPhoneVerified ? 'Phone Verified' : 'Phone Unverified'}
      </Badge>
      <Badge variant={isEmailVerified ? 'success' : 'neutral'}>
        <MailCheck className="h-3 w-3" />
        {isEmailVerified ? 'Email Verified' : 'Email Unverified'}
      </Badge>
    </div>
  );
}
