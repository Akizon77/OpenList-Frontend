import {
  Button,
  createDisclosure,
  Heading,
  HStack,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Textarea,
} from "@hope-ui/solid"
import { createSignal, onCleanup, Show } from "solid-js"
import { useFetch, useT } from "~/hooks"
import { Group, PEmptyResp, PResp } from "~/types"
import {
  buildIndex,
  updateIndex,
  handleResp,
  handleRespWithNotifySuccess,
  r,
} from "~/utils"
import CommonSettings from "../settings/Common"
import IndexProgressCard from "./IndexProgressCard"
import { IndexProgress, isIndexRunning } from "./progress"

const Indexes = () => {
  const t = useT()
  const [progress, setProgress] = createSignal<IndexProgress>()
  const [progressLoading, getProgressReq] = useFetch((): PResp<IndexProgress> =>
    r.get("/admin/index/progress"),
  )
  const [refreshTimeout, setRefreshTimeout] = createSignal<number | undefined>()
  const resetRefreshTimeout = (run: boolean) => {
    if (refreshTimeout()) {
      clearTimeout(refreshTimeout())
    }
    if (run) {
      setRefreshTimeout(window.setTimeout(refreshProgress, 2000))
    } else {
      setRefreshTimeout(undefined)
    }
  }
  onCleanup(() => resetRefreshTimeout(false))
  const refreshProgress = async () => {
    const resp = await getProgressReq()
    handleResp(
      resp,
      (data) => {
        setProgress(data)
        resetRefreshTimeout(isIndexRunning(data))
      },
      (_, code) => {
        resetRefreshTimeout(code !== 404)
      },
    )
  }
  refreshProgress()
  const [rebuildLoading, rebuildReq] = useFetch(buildIndex)
  const rebuild = async () => {
    const resp = await rebuildReq()
    handleRespWithNotifySuccess(resp)
    refreshProgress()
  }
  const [clearIndexLoading, clearIndexReq] = useFetch((): PEmptyResp =>
    r.post("/admin/index/clear"),
  )
  const clearIndex = async () => {
    const resp = await clearIndexReq()
    handleRespWithNotifySuccess(resp)
    refreshProgress()
  }
  const [stopBuildLoading, stopBuildReq] = useFetch((): PEmptyResp =>
    r.post("/admin/index/stop"),
  )
  const stopBuild = async () => {
    const resp = await stopBuildReq()
    handleRespWithNotifySuccess(resp)
    refreshProgress()
  }

  let updatePathsRef: HTMLTextAreaElement
  let updateMaxDepthRef: HTMLInputElement
  const [updateLoading, updateReq] = useFetch(updateIndex)
  const update = async () => {
    let updatePaths: string[] = []
    if (updatePathsRef!.value) {
      updatePaths = updatePathsRef!.value.split("\n")
    }
    let updateMaxDepth = 20
    if (updateMaxDepthRef!.value) {
      updateMaxDepth = parseInt(updateMaxDepthRef!.value)
    }
    const resp = await updateReq(updatePaths, updateMaxDepth)
    handleRespWithNotifySuccess(resp)
    refreshProgress()
  }
  const { isOpen, onOpen, onClose } = createDisclosure()
  return (
    <>
      <Heading>{t("indexes.index_header")}</Heading>
      <CommonSettings group={Group.INDEX} />
      <Heading>{t("indexes.current")}</Heading>
      <Show when={progress()}>
        <IndexProgressCard progress={progress()!} />
      </Show>
      <HStack spacing="$2" wrap="wrap">
        <Button
          colorScheme="accent"
          onClick={[refreshProgress, undefined]}
          loading={progressLoading()}
        >
          {t("global.refresh")}
        </Button>
        <Button
          colorScheme="danger"
          onClick={[clearIndex, undefined]}
          loading={clearIndexLoading()}
        >
          {t("indexes.clear")}
        </Button>
        <Button
          colorScheme="warning"
          onClick={[stopBuild, undefined]}
          loading={stopBuildLoading()}
          disabled={!isIndexRunning(progress())}
        >
          {t("indexes.stop")}
        </Button>
        <Button onClick={[rebuild, undefined]} loading={rebuildLoading()}>
          {t(`indexes.${progress()?.is_done ? "rebuild" : "build"}`)}
        </Button>
      </HStack>
      <Button onClick={onOpen}>{t(`indexes.update`)}</Button>
      <Modal opened={isOpen()} onClose={onClose}>
        <ModalOverlay />
        <ModalContent>
          <ModalCloseButton />
          <ModalHeader>{t(`indexes.update`)}</ModalHeader>
          <ModalBody>
            <Heading>{t("indexes.paths_to_update")}</Heading>
            <Textarea ref={updatePathsRef!}></Textarea>
            <Heading>{t("indexes.max_depth")}</Heading>
            <Input value={20} type="number" ref={updateMaxDepthRef!} />
          </ModalBody>
          <ModalFooter>
            <Button onClick={[update, undefined]} loading={updateLoading()}>
              {t(`indexes.update`)}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  )
}

export default Indexes
