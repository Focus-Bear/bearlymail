import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";

import { makeEncryptedColumnTransformer } from "../../encryption/encryption.helper";
import { User } from "./user.entity";

/**
 * Memory of a suggested Q&A the user dismissed, so Q&A learning does not
 * suggest it again. Suggestions are hard-deleted on dismiss, and learning reads
 * months of replies, so without this row the same suggestion would come back
 * on the next run.
 */
@Entity("dismissed_qas")
@Index("IDX_dismissed_qas_userId", ["userId"])
export class DismissedQa {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid" })
  userId: string;

  @Column("text", {
    transformer: makeEncryptedColumnTransformer("dismissed_qas.question"),
  })
  question: string;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: User;
}
