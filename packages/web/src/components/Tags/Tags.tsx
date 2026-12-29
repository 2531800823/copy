import type {FC} from 'react';
import {IconChevronDown} from '@douyinfe/semi-icons';
import {Dropdown} from '@douyinfe/semi-ui';
import {useDebounceFn} from 'ahooks';
import classnames from 'classnames';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import useCardStore, {useVisibleTags} from '../../store/useCardStore';
import styles from './Tags.module.less';

interface TagsProps {
  maxWidth?: number; // 允许最大宽度，不传则自动计算
}

/**
 * 标签组件，支持多彩样式和选中状态
 * 当标签过多时自动折叠显示
 */
const Tags: FC<TagsProps> = ({maxWidth}) => {
  const tags = useVisibleTags();
  const activeTag = useCardStore((state) => state.activeTag);
  const setActiveTag = useCardStore((state) => state.setActiveTag);
  const [visibleTags, setVisibleTags] = useState<number>(tags.length);
  const [needFolding, setNeedFolding] = useState<boolean>(false); // 是否需要折叠
  const tagsContainerRef = useRef<HTMLDivElement>(null);
  const tagRefs = useRef<Array<HTMLDivElement | null>>([]);

  const handleTagClick = (id: string) => {
    setActiveTag(id);
  };

  const isDefault = activeTag === 'all';

  /**
   * 只测量允许显示的标签，折叠到「更多」的标签仍可选择。
   */
  const {run: calculateVisibleTags, flush} = useDebounceFn(
    () => {
      if (!tagsContainerRef.current) return;

      // 获取容器可用宽度
      const containerMaxWidth =
        maxWidth || tagsContainerRef.current.parentElement?.clientWidth || 0;

      if (containerMaxWidth === 0) return;

      const otherWidth = window.innerWidth >= 500 ? 175 : 102;
      // 扣除操作按钮和左右内边距。
      const availableWidth = containerMaxWidth - otherWidth - 24;

      // 计算所有标签的总宽度
      let totalTagsWidth = 0;
      tagRefs.current.forEach((tagRef, index) => {
        if (tagRef) {
          totalTagsWidth += tagRef.offsetWidth + (index > 0 ? 6 : 0); // 加上间距
        }
      });

      // 判断是否需要折叠
      const shouldFold = totalTagsWidth > availableWidth;
      setNeedFolding(shouldFold);

      if (!shouldFold) {
        // 宽度足够，显示所有标签
        setVisibleTags(tags.length + 1); // +1 是因为包含"全部"标签
        return;
      }

      // 宽度不够，计算能显示多少个标签
      // 计算默认"全部"标签的宽度
      const allTagWidth = tagRefs.current[0]?.offsetWidth || 0;
      let usedWidth = allTagWidth + 24 + 6; // 预留折叠按钮和间距

      let visibleCount = 1; // 默认至少显示"全部"标签

      // 计算能显示多少个标签
      for (let i = 1; i <= tags.length; i++) {
        const tagWidth = tagRefs.current[i]?.offsetWidth || 0;
        if (usedWidth + tagWidth + 6 > availableWidth) break;

        usedWidth += tagWidth + 6;
        visibleCount++;
      }

      setVisibleTags(visibleCount);
    },
    {
      wait: 100,
    }
  );

  /** 显隐或排序变化时立即重排，只有窗口缩放保留防抖。 */
  useLayoutEffect(() => {
    calculateVisibleTags();
    flush();
  }, [tags, maxWidth, calculateVisibleTags, flush]);

  useEffect(() => {
    window.addEventListener('resize', calculateVisibleTags);

    return () => {
      window.removeEventListener('resize', calculateVisibleTags);
    };
  }, [calculateVisibleTags]);

  // 渲染单个标签
  const renderTag = (
    id: string,
    name: string,
    color: string,
    isSelected: boolean
  ) => {
    return (
      <div
        key={id}
        className={classnames(styles.tag, isSelected && styles.selected)}
        style={{
          backgroundColor: isSelected ? color : '#ffffff',
          color: isSelected ? '#ffffff' : color,
          borderColor: color,
        }}
        onClick={() => handleTagClick(id)}>
        {name}
      </div>
    );
  };

  // 渲染下拉菜单中的标签
  const renderDropdownMenu = () => {
    if (!needFolding || visibleTags >= tags.length + 1) return null;

    const overflowTags = tags.slice(visibleTags - 1);

    return (
      <Dropdown.Menu>
        {overflowTags.map((item) => {
          const isSelected = activeTag === item.id;
          const tagColor = item.color || '#1677ff'; // 提供默认颜色
          return (
            <Dropdown.Item
              key={item.id}
              onClick={() => handleTagClick(item.id)}>
              <div
                className={styles.dropdownTag}
                style={{
                  backgroundColor: isSelected ? tagColor : '#ffffff',
                  color: isSelected ? '#ffffff' : tagColor,
                  borderColor: tagColor,
                }}>
                {item.name}
              </div>
            </Dropdown.Item>
          );
        })}
      </Dropdown.Menu>
    );
  };

  return (
    <>
      <div className={styles.tags} ref={tagsContainerRef}>
        {/* 全部标签始终显示 */}
        {renderTag('all', '全部', '#1677ff', isDefault)}

        {/* 可见的标签：如果需要折叠就部分显示，否则全部显示 */}
        {(needFolding ? tags.slice(0, visibleTags - 1) : tags).map((item) => {
          const isSelected = activeTag === item.id;
          const tagColor = item.color || '#1677ff'; // 提供默认颜色
          return renderTag(item.id, item.name, tagColor, isSelected);
        })}

        {/* 仅在可见标签放不下时显示折叠菜单 */}
        {needFolding && visibleTags < tags.length + 1 && (
          <Dropdown
            trigger="click"
            position="bottomLeft"
            content={renderDropdownMenu()}>
            <div className={styles.moreButton}>
              <IconChevronDown />
            </div>
          </Dropdown>
        )}
      </div>

      <div
        className={styles.tags}
        aria-hidden="true"
        style={{visibility: 'hidden', position: 'fixed', width: 'max-content'}}>
        <div
          ref={(ref) => {
            tagRefs.current[0] = ref;
          }}
          className={classnames(styles.tag)}>
          全部
        </div>
        {tags.map((item, index) => {
          return (
            <div
              key={item.id}
              ref={(ref) => {
                tagRefs.current[index + 1] = ref;
              }}
              className={classnames(styles.tag)}>
              {item.name}
            </div>
          );
        })}
      </div>
    </>
  );
};

export default Tags;
