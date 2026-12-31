import {
  Badge,
  Box,
  Center,
  createDisclosure,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  Heading,
  HStack,
  IconButton,
  Tooltip,
  useColorModeValue,
} from "@hope-ui/solid"
import { createEffect, createMemo, onCleanup, Show } from "solid-js"
import { TiThMenu } from "solid-icons/ti"
import { IoExit } from "solid-icons/io"
import { BsBell, BsBellFill } from "solid-icons/bs"
import { SwitchColorMode, SwitchLanguageWhite } from "~/components"
import { useFetch, useRouter, useT } from "~/hooks"
import { isGo } from "~/utils/backend"
import { me } from "~/store"
import { SideMenu } from "./SideMenu"
import { side_menu_items } from "./sidemenu_items"
import { changeToken, handleResp, notify, r } from "~/utils"
import { PResp, UserMethods } from "~/types"
import { formatUnreadBadge } from "./notifications/helpers"
import { tx } from "./notifications/i18n"
import { startUnreadPolling, unreadCount } from "./notifications/state"
const { isOpen, onOpen, onClose } = createDisclosure()
const [logOutReqLoading, logOutReq] = useFetch((): PResp<any> =>
  r.get("/auth/logout"),
)

const Header = () => {
  const t = useT()
  const { to } = useRouter()
  const isAdmin = createMemo(() => isGo() && UserMethods.is_admin(me()))
  const badgeText = createMemo(() => formatUnreadBadge(unreadCount()))

  createEffect(() => {
    if (!isAdmin()) return
    const stop = startUnreadPolling()
    onCleanup(stop)
  })

  const logOut = async () => {
    handleResp(await logOutReq(), () => {
      changeToken()
      notify.success(t("manage.logout_success"))
      to(`/@login?redirect=${encodeURIComponent(location.pathname)}`)
    })
  }
  return (
    <Box
      as="header"
      position="sticky"
      top="0"
      left="0"
      right="0"
      zIndex="$sticky"
      height="64px"
      flexShrink={0}
      shadow="$md"
      p="$4"
      bgColor={useColorModeValue("$background", "$neutral2")()}
    >
      <Flex alignItems="center" justifyContent="space-between" h="$full">
        <HStack spacing="$2">
          <IconButton
            aria-label="menu"
            icon={<TiThMenu />}
            display={{ "@sm": "none" }}
            onClick={onOpen}
            size="sm"
          />
          <Heading
            fontSize="$xl"
            color="$info9"
            cursor="pointer"
            onClick={() => {
              to("/@manage")
            }}
          >
            {t("manage.title")}
          </Heading>
        </HStack>
        <HStack spacing="$2">
          <Show when={isAdmin()}>
            <Tooltip
              label={
                unreadCount() > 0
                  ? tx(
                      `通知中心（${unreadCount()} 条未读）`,
                      `Notification Center (${unreadCount()} unread)`,
                    )
                  : tx("通知中心", "Notification Center")
              }
            >
              <Box position="relative" display="inline-flex">
                <IconButton
                  aria-label={
                    unreadCount() > 0
                      ? tx(
                          `通知中心，${unreadCount()} 条未读`,
                          `Notification Center, ${unreadCount()} unread`,
                        )
                      : tx("通知中心", "Notification Center")
                  }
                  icon={unreadCount() > 0 ? <BsBellFill /> : <BsBell />}
                  variant="ghost"
                  colorScheme={unreadCount() > 0 ? "info" : "neutral"}
                  onClick={() => {
                    to("/@manage/settings/notifications")
                  }}
                  size="sm"
                />
                <Show when={badgeText()}>
                  <Badge
                    position="absolute"
                    top="-4px"
                    right="-6px"
                    minW="18px"
                    h="18px"
                    px="4px"
                    display="inline-flex"
                    alignItems="center"
                    justifyContent="center"
                    rounded="$full"
                    fontSize="10px"
                    lineHeight="1"
                    variant="solid"
                    colorScheme="danger"
                    pointerEvents="none"
                  >
                    {badgeText()}
                  </Badge>
                </Show>
              </Box>
            </Tooltip>
          </Show>
          <IconButton
            aria-label="logout"
            icon={<IoExit />}
            loading={logOutReqLoading()}
            onClick={logOut}
            size="sm"
          />
        </HStack>
      </Flex>
      <Drawer opened={isOpen()} placement="left" onClose={onClose}>
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader color="$info9">{t("manage.title")}</DrawerHeader>
          <DrawerBody>
            <SideMenu items={side_menu_items} />
            <Center>
              <HStack spacing="$4" p="$2" color="$neutral11">
                <SwitchLanguageWhite />
                <SwitchColorMode />
              </HStack>
            </Center>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </Box>
  )
}

export { Header, onClose }
