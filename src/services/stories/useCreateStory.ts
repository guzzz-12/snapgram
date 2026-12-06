import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useCreatePublicationModal } from "@/hooks/useCreatePublicationModal";
import { createStoryFn, type CreateStoryProps } from "@/repositories/storiesRepository";
import { errorMessage } from "@/utils/errorMessage";

/** Hook para crear una historia */
const useCreateStory = (props: CreateStoryProps) => {
  const queryClient = useQueryClient();

  const { setOpen } = useCreatePublicationModal();

  const { mutate, isPending } = useMutation({
    mutationFn: () => createStoryFn(props),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stories"] });
      setOpen({ open: false, publicationType: null });
    },
    onError: (error) => {
      const message = errorMessage(error);
      toast.error(message);
    },
  });

  return {
    createStory: mutate,
    isLoading: isPending,
  };
};

export default useCreateStory;