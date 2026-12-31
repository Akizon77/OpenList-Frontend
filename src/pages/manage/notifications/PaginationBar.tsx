import { Button, Flex, HStack, Text } from "@hope-ui/solid"
import { createMemo } from "solid-js"
import { computePagination } from "./helpers"
import { tx } from "./i18n"

export interface PaginationBarProps {
  total: number
  page: number
  perPage: number
  loading?: boolean
  onPageChange: (page: number) => void
}

export const PaginationBar = (props: PaginationBarProps) => {
  const info = createMemo(() =>
    computePagination(props.total, props.page, props.perPage),
  )

  return (
    <Flex
      w="$full"
      pt="$2"
      justifyContent="space-between"
      alignItems={{ "@initial": "start", "@sm": "center" }}
      direction={{ "@initial": "column", "@sm": "row" }}
      gap="$2"
    >
      <Text fontSize="$sm" color="$neutral11">
        {tx(
          `共 ${props.total} 条 · 第 ${info().page} / ${info().totalPages} 页`,
          `${props.total} total · Page ${info().page} of ${info().totalPages}`,
        )}
      </Text>
      <HStack spacing="$2">
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          disabled={!info().hasPrev || props.loading}
          onClick={() => props.onPageChange(info().page - 1)}
        >
          {tx("上一页", "Previous")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          disabled={!info().hasNext || props.loading}
          onClick={() => props.onPageChange(info().page + 1)}
        >
          {tx("下一页", "Next")}
        </Button>
      </HStack>
    </Flex>
  )
}
