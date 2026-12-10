import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('revoked_tokens')
@Index('idx_revoked_tokens_expires_at', ['expiresAt'])
export class RevokedToken {
  @PrimaryColumn({ type: 'uuid' })
  jti: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;
}
