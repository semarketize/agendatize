import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface Props {
  originalSize: number;
  compressedSize: number;
  reductionPercent: number;
  onDismiss: () => void;
}

const formatSize = (bytes: number) =>
  bytes > 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${(bytes / 1024).toFixed(0)} KB`;

export default function CompressionToast({ originalSize, compressedSize, reductionPercent, onDismiss }: Props) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => { setVisible(false); setTimeout(onDismiss, 300); }, 5000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ x: 300, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 300, opacity: 0 }}
          className="fixed top-4 right-4 z-[9999] w-80 rounded-xl border bg-card p-4 shadow-xl"
        >
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="h-5 w-5 text-success" />
            <span className="font-semibold text-sm text-foreground">Imagem otimizada!</span>
          </div>
          <div className="text-xs text-muted-foreground space-y-1">
            <p>Original: {formatSize(originalSize)} → {formatSize(compressedSize)}</p>
            <Progress value={reductionPercent} className="h-2" />
            <p className="text-success font-medium">{reductionPercent}% de redução</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
