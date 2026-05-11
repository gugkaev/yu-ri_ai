from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('chats', '0005_chat_project'),
    ]

    operations = [
        migrations.AddField(
            model_name='chat',
            name='is_pinned',
            field=models.BooleanField(default=False, db_index=True, verbose_name='Закреплён'),
        ),
    ]
