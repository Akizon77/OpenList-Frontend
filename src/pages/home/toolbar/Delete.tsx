import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  createDisclosure,
} from "@hope-ui/solid"
import { createSignal, onCleanup } from "solid-js"
import { useFetch, usePath, useRouter, useT } from "~/hooks"
import {
  resumeRemovalLabel,
  resumeRemovalPrompt,
  selectedRemovalMode,
} from "./removal"
import { objStore, password, selectedObjs, userCan } from "~/store"
import {
  bus,
  fsHideEmbyResume,
  fsRemove,
  handleRespWithNotifySuccess,
} from "~/utils"

export const Delete = () => {
  const t = useT()
  const { isOpen, onOpen, onClose } = createDisclosure()
  const [selection, setSelection] = createSignal<{
    dir: string
    names: string[]
    resume: boolean
  }>()
  const [loading, ok] = useFetch(
    (target: NonNullable<ReturnType<typeof selection>>) =>
      target.resume
        ? fsHideEmbyResume(target.dir, target.names, password())
        : fsRemove(target.dir, target.names),
  )
  const { refresh } = usePath()
  const { pathname, isShare } = useRouter()
  const handler = (name: string) => {
    if (
      name === "delete" &&
      userCan("delete") &&
      objStore.write &&
      !isShare()
    ) {
      const mode = selectedRemovalMode()
      if (!mode) return
      setSelection({
        dir: pathname(),
        names: selectedObjs().map((obj) => obj.name),
        resume: mode === "resume",
      })
      onOpen()
    }
  }
  bus.on("tool", handler)
  onCleanup(() => {
    bus.off("tool", handler)
  })
  return (
    <Modal
      blockScrollOnMount={false}
      opened={isOpen()}
      onClose={onClose}
      size={{
        "@initial": "xs",
        "@md": "md",
      }}
    >
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          {selection()?.resume
            ? resumeRemovalLabel()
            : t("home.toolbar.delete")}
        </ModalHeader>
        <ModalBody>
          <p>
            {selection()?.resume
              ? resumeRemovalPrompt()
              : t("home.toolbar.delete-tips")}
          </p>
        </ModalBody>
        <ModalFooter display="flex" gap="$2">
          <Button onClick={onClose} colorScheme="neutral">
            {t("global.cancel")}
          </Button>
          <Button
            colorScheme="danger"
            loading={loading()}
            onClick={async () => {
              const target = selection()
              if (!target || target.dir !== pathname() || loading())
                return onClose()
              const resp = await ok(target)
              const finish = () => {
                if (pathname() === target.dir) void refresh()
                onClose()
              }
              handleRespWithNotifySuccess(
                resp,
                finish,
                target.resume ? finish : undefined,
              )
            }}
          >
            {t("global.confirm")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
