from django.db import models
from django.core.exceptions import ValidationError

from core.mixins import TimestampMixin


class Tag(TimestampMixin, models.Model):
    TAG_TYPE_CHOICES = [
        ('SPACE', 'space'),
        ('TAG', '标签'),
    ]

    name = models.CharField(max_length=100, verbose_name='标签名称')
    color = models.CharField(max_length=7, default='#4A90E2', verbose_name='主题色')
    tag_type = models.CharField(
        max_length=20,
        choices=TAG_TYPE_CHOICES,
        verbose_name='标签类型',
    )
    category = models.CharField(
        max_length=50,
        blank=True,
        default='',
        db_index=True,
        verbose_name='标签分类',
    )
    sort_order = models.IntegerField(default=0, verbose_name='排序序号')

    class Meta:
        db_table = 'lms_tag'
        verbose_name = '标签'
        verbose_name_plural = '标签'
        ordering = ['tag_type', 'sort_order', 'name']
        unique_together = [['name', 'tag_type']]

    def clean(self):
        super().clean()
        self.category = (self.category or '').strip()
        if self.tag_type == 'SPACE':
            self.category = ''

    def save(self, *args, **kwargs):
        self.full_clean()
        return super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.name} ({self.get_tag_type_display()})'
