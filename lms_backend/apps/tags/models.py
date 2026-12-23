from django.db import models
from django.core.exceptions import ValidationError

from core.mixins import TimestampMixin


class TagCategory(TimestampMixin, models.Model):
    name = models.CharField(max_length=50, unique=True, verbose_name='分类名称')
    sort_order = models.IntegerField(default=0, verbose_name='排序序号')

    class Meta:
        db_table = 'lms_tag_category'
        verbose_name = '标签分类'
        verbose_name_plural = '标签分类'
        ordering = ['sort_order', 'id']

    def clean(self):
        super().clean()
        self.name = (self.name or '').strip()
        if not self.name:
            raise ValidationError('分类名称不能为空')

    def save(self, *args, **kwargs):
        self.full_clean()
        return super().save(*args, **kwargs)

    def __str__(self):
        return self.name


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
    category = models.ForeignKey(
        TagCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='tags',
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
        if self.tag_type == 'SPACE':
            self.category = None

    def save(self, *args, **kwargs):
        self.full_clean()
        return super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.name} ({self.get_tag_type_display()})'
