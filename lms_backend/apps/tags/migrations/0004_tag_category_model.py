# Generated manually for TagCategory normalization.

from django.db import migrations, models
import django.db.models.deletion


DEFAULT_CATEGORY_ORDER = ('所属系统', '所属类别', '执行平台', '应急对象')


def migrate_tag_categories(apps, schema_editor):
    Tag = apps.get_model('tags', 'Tag')
    TagCategory = apps.get_model('tags', 'TagCategory')

    raw_names = {
        (name or '').strip()
        for name in Tag.objects.filter(tag_type='TAG').values_list('category', flat=True)
    }
    raw_names.discard('')
    if not raw_names:
        return

    priority = {name: index for index, name in enumerate(DEFAULT_CATEGORY_ORDER)}
    ordered_names = sorted(
        raw_names,
        key=lambda name: (priority.get(name, len(DEFAULT_CATEGORY_ORDER)), name),
    )

    categories_by_name = {}
    for sort_order, name in enumerate(ordered_names, start=1):
        category_obj, _ = TagCategory.objects.get_or_create(
            name=name,
            defaults={'sort_order': sort_order},
        )
        categories_by_name[name] = category_obj

    for tag in Tag.objects.filter(tag_type='TAG').exclude(category=''):
        cat_name = (tag.category or '').strip()
        if cat_name in categories_by_name:
            tag.category_ref = categories_by_name[cat_name]
            tag.save(update_fields=['category_ref'])


class Migration(migrations.Migration):

    dependencies = [
        ('tags', '0003_remove_tag_allow_knowledge_remove_tag_allow_question_and_more'),
    ]

    operations = [
        migrations.CreateModel(
            name='TagCategory',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='创建时间')),
                ('updated_at', models.DateTimeField(auto_now=True, verbose_name='更新时间')),
                ('name', models.CharField(max_length=50, unique=True, verbose_name='分类名称')),
                ('sort_order', models.IntegerField(default=0, verbose_name='排序序号')),
            ],
            options={
                'verbose_name': '标签分类',
                'verbose_name_plural': '标签分类',
                'db_table': 'lms_tag_category',
                'ordering': ['sort_order', 'id'],
            },
        ),
        migrations.AddField(
            model_name='tag',
            name='category_ref',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='tags',
                to='tags.tagcategory',
                verbose_name='标签分类',
            ),
        ),
        migrations.RunPython(migrate_tag_categories, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name='tag',
            name='category',
        ),
        migrations.RenameField(
            model_name='tag',
            old_name='category_ref',
            new_name='category',
        ),
    ]
