import axios from 'axios';

import { API_URL } from 'config/api';

/** The JSON body of `GET /emails/:id/attachments/:attachmentId`. */
interface AttachmentContentResponse {
  base64Content: string;
  filename: string;
  mimeType: string;
  size: number;
}

export interface AttachmentContent {
  bytes: Uint8Array<ArrayBuffer>;
  /** The MIME type the sender gave the attachment. */
  mimeType: string;
}

export const buildAttachmentUrl = (emailId: string, attachmentId: string): string =>
  `${API_URL}/emails/${emailId}/attachments/${attachmentId}`;

export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** Fetches one attachment's bytes from the API. */
export async function fetchAttachmentContent(emailId: string, attachmentId: string): Promise<AttachmentContent> {
  const response = await axios.get<AttachmentContentResponse>(buildAttachmentUrl(emailId, attachmentId), {
    responseType: 'json',
  });
  return { bytes: base64ToBytes(response.data.base64Content), mimeType: response.data.mimeType };
}
