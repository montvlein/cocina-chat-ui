export interface MessageInputProps {
  placeholder?: string;
  value?: string;
  onSend?: (message: string) => void;
  onInputChange?: (value: string) => void;
  disabled?: boolean;
  isTyping?: boolean;
}
